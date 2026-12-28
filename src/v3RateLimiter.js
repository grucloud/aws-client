import {
  all,
  assign,
  get,
  gt,
  gte,
  pipe,
  switchCase,
  tap,
  when,
} from "riocuru";
import { sleep } from "./signal.js";

// The adaptive mode of the AWS SDK: once a service throttles, the client measures its rate of
// requests, lowers it, then raises it slowly (CUBIC). Before that, nothing waits.

const BETA = 0.7;

const SCALE = 0.4;

const SMOOTH = 0.8;

const SLOWEST = 0.5;

const seconds = () => Date.now() / 1000;

const precise = (value) => Number(value.toFixed(8));

const createState = (now) => ({
  isEnabled: false,
  tokens: 0,
  maxTokens: 1,
  fillRate: SLOWEST,
  filledAt: 0,
  measuredRate: 0,
  count: 0,
  measuredAt: Math.floor(now),
  lastMaxRate: 0,
  throttledAt: now,
});

// The rate is measured twice a second.
const measure = pipe(
  assign({
    count: ({ count }) => count + 1,
    half: ({ now }) => Math.floor(now * 2) / 2,
  }),
  when(
    gt(get("half"), get("measuredAt")),
    assign({
      measuredRate: ({ count, half, measuredAt, measuredRate }) =>
        precise(
          (count / (half - measuredAt)) * SMOOTH + measuredRate * (1 - SMOOTH),
        ),
      count: () => 0,
      measuredAt: get("half"),
    }),
  ),
);

const windowOf = ({ lastMaxRate }) =>
  precise(Math.cbrt((lastMaxRate * (1 - BETA)) / SCALE));

const slowDown = pipe(
  assign({
    lastMaxRate: switchCase(
      get("isEnabled"),
      ({ measuredRate, fillRate }) => Math.min(measuredRate, fillRate),
      get("measuredRate"),
    ),
    throttledAt: get("now"),
    isEnabled: () => true,
  }),
  assign({ rate: ({ lastMaxRate }) => precise(lastMaxRate * BETA) }),
);

const speedUp = assign({
  rate: (state) =>
    precise(
      SCALE * (state.now - state.throttledAt - windowOf(state)) ** 3 +
        state.lastMaxRate,
    ),
});

const refill = pipe(
  when(
    get("filledAt"),
    assign({
      tokens: ({ tokens, maxTokens, fillRate, filledAt, now }) =>
        Math.min(maxTokens, tokens + (now - filledAt) * fillRate),
    }),
  ),
  assign({ filledAt: get("now") }),
);

const setRate = pipe(
  refill,
  assign({
    rate: ({ rate, measuredRate }) => Math.min(rate, 2 * measuredRate),
  }),
  assign({
    fillRate: ({ rate }) => Math.max(rate, SLOWEST),
    maxTokens: ({ rate }) => Math.max(rate, 1),
  }),
  assign({ tokens: ({ tokens, maxTokens }) => Math.min(tokens, maxTokens) }),
);

const atNow = assign({ now: seconds });

const next = pipe(
  atNow,
  measure,
  switchCase(get("isThrottled"), slowDown, speedUp),
  setRate,
);

const missingToken = all({
  delay: ({ limiter: { state } }) =>
    ((1 - state.tokens) / state.fillRate) * 1000,
  signal: get("signal"),
});

const waitForToken = pipe(
  tap((context) => pipe(context, missingToken, context.limiter.pause)),
  // eslint-disable-next-line riocuru/no-passthrough-wrapper -- take is defined below.
  (context) => take(context),
);

const spend = ({ limiter }) => {
  limiter.state = { ...limiter.state, tokens: limiter.state.tokens - 1 };
};

const fill = tap(({ limiter }) => {
  limiter.state = refill(atNow(limiter.state));
});

const take = when(
  get("limiter.state.isEnabled"),
  pipe(
    fill,
    switchCase(gte(get("limiter.state.tokens"), 1), spend, waitForToken),
  ),
);

const update = ({ limiter, isThrottled }) => {
  limiter.state = next({ ...limiter.state, isThrottled });
};

const withLimiter = (limiter) => assign({ limiter: () => limiter });

const toApi = (limiter) => ({
  // Waits for the turn of a request: { signal }
  take: pipe(withLimiter(limiter), take),
  // After each answer: { isThrottled }
  update: pipe(withLimiter(limiter), update),
});

// pause: another one for the tests
export const createRateLimiter = ({ pause = sleep } = {}) =>
  pipe({ pause }, assign({ state: pipe(seconds, createState) }), toApi);
