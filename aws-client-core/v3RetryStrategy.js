/* eslint-disable riocuru/no-multiple-params -- The API of the strategies of the AWS SDK. */
import {
  all,
  and,
  assign,
  eq,
  every,
  get,
  gte,
  isFunction,
  isIn,
  lt,
  pipe,
  reject,
  switchCase,
  tap,
  unless,
  clamp,
} from "riocuru";
import { createRateLimiter } from "./v3RateLimiter.js";
import { sleep } from "./signal.js";

// The strategies of the AWS SDK: they decide if a request is sent again, and wait before.
// A strategy of another package, such as ConfiguredRetryStrategy, has the same functions.

// When a service is down, a client which tries everything again makes it worse: each
// attempt takes from the quota of the client, and each success gives back.
const QUOTA = 500;

const LONGEST = 20e3;

const LONGEST_EXTRA = 5e3;

const createToken = ({ count = 0, cost, delay = 0 }) => ({
  getRetryCount: () => count,
  getRetryDelay: () => 0,
  getRetryCost: () => cost,
  $retryLog: { acquisitionDelay: delay },
});

const isThrottling = eq(get("info.errorType"), "THROTTLING");

const costOf = switchCase(isThrottling, 5, 14);

const baseOf = switchCase(isThrottling, 1e3, get("baseDelay"));

// A random time, up to twice as long after each attempt
const randomDelay = ({ base, count }) =>
  Math.floor(Math.random() * Math.min(base * 2 ** count, LONGEST));

// The AWS SDK waits as long as the service asks, up to 5 seconds more than its own delay.
export const delayOf = pipe(
  assign({ random: randomDelay }),
  switchCase(
    get("info.retryAfterHint"),
    ({ random, info }) =>
      pipe(
        info,
        get("retryAfterHint"),
        (time) => time - Date.now(),
        clamp(random, random + LONGEST_EXTRA),
      ),
    get("random"),
  ),
);

const canRetry = and(
  pipe(get("info.errorType"), isIn(["THROTTLING", "TRANSIENT"])),
  lt(({ count }) => count + 1, get("maxAttempts")),
  gte(get("strategy.capacity"), costOf),
);

const renew = pipe(
  assign({ base: baseOf, cost: costOf }),
  tap(({ strategy, cost }) => {
    strategy.capacity -= cost;
  }),
  assign({ delay: delayOf }),
  tap(sleep),
  all({
    count: ({ count }) => count + 1,
    cost: get("cost"),
    delay: get("delay"),
  }),
  createToken,
);

const refuse = () => reject(new Error("No retry token available"));

const refresh = switchCase(canRetry, renew, refuse);

const firstToken = () => Promise.try(createToken, {});

export const createStandardStrategy = ({ maxAttempts, baseDelay = 50 }) => ({
  mode: "standard",
  capacity: QUOTA,
  acquireInitialRetryToken: firstToken,
  // signal: only from our clients, it stops the wait
  refreshRetryTokenForRetry(token, info, { signal } = {}) {
    return Promise.try(refresh, {
      strategy: this,
      maxAttempts,
      baseDelay,
      count: token.getRetryCount(),
      info,
      signal,
    });
  },
  recordSuccess(token) {
    this.capacity = Math.min(
      QUOTA,
      this.capacity + (token.getRetryCost() ?? 1),
    );
  },
});

const isThrottled = all({ isThrottled: isThrottling });

export const createAdaptiveStrategy = pipe(
  all({ standard: createStandardStrategy, limiter: () => createRateLimiter() }),
  ({ standard, limiter }) => ({
    mode: "adaptive",
    acquireInitialRetryToken: (scope, options = {}) =>
      pipe(options, tap(limiter.take), () =>
        standard.acquireInitialRetryToken(),
      ),
    refreshRetryTokenForRetry: (token, info, options = {}) =>
      pipe(
        { info },
        isThrottled,
        limiter.update,
        () => standard.refreshRetryTokenForRetry(token, info, options),
        tap(() => limiter.take(options)),
      ),
    recordSuccess: (token) =>
      pipe({ isThrottled: false }, limiter.update, () =>
        standard.recordSuccess(token),
      ),
  }),
);

const METHODS = [
  "acquireInitialRetryToken",
  "refreshRetryTokenForRetry",
  "recordSuccess",
];

const isStrategy = (strategy) =>
  pipe(
    METHODS,
    every((name) => isFunction(strategy[name])),
  );

const unsupported = () =>
  reject(
    new TypeError(
      `Expected a retryStrategy with the functions ${METHODS.join(", ")}`,
    ),
  );

// { retryStrategy, retryMode, maxAttempts, baseDelay } => a strategy, for all the requests of a client
export const toStrategy = switchCase(
  get("retryStrategy"),
  pipe(get("retryStrategy"), unless(isStrategy, unsupported)),
  eq(get("retryMode"), "adaptive"),
  createAdaptiveStrategy,
  createStandardStrategy,
);
