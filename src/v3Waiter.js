import { setTimeout as sleep } from "node:timers/promises";
import {
  all,
  and,
  assign,
  eq,
  every,
  find,
  filter,
  get,
  gt,
  identity,
  includes,
  isEmpty,
  isObject,
  lt,
  lte,
  map,
  not,
  or,
  pipe,
  reject,
  switchCase,
  tap,
  tryCatch,
  unless,
  when,
} from "riocuru";
import { toSignal } from "./signal.js";

// waitUntilBucketExists({ client, maxWaitTime: 60 }, { Bucket }), as in the AWS SDK:
// the operation is sent until its output, or its error, has the expected value.

const compareOutput = (compare) => (acceptor) =>
  pipe(get("output"), acceptor.read, compare(acceptor.expected));

// The matchers of the models: acceptor => ({ output, error }) => boolean
const MATCHERS = {
  success: ({ expected }) =>
    switchCase(
      get("error"),
      not(() => expected),
      () => expected,
    ),
  errorType: ({ expected }) => eq(get("error.name"), expected),
  stringEquals: compareOutput(eq),
  booleanEquals: compareOutput(eq),
  allStringEquals: compareOutput((expected) =>
    and(not(isEmpty), every(eq(expected))),
  ),
  anyStringEquals: compareOutput(includes),
};

// ["SUCCESS", "stringEquals", "ACTIVE", ({ Table }) => Table.TableStatus]
const toAcceptor = ([state, matcher, expected, read]) => ({
  state,
  // A field which is missing does not match.
  matches: tryCatch(MATCHERS[matcher]({ expected, read }), () => false),
});

const sendCommand = tryCatch(
  pipe(
    ({ client, command, signal }) =>
      client.send(command, { abortSignal: signal }),
    all({ output: identity, reason: identity }),
  ),
  all({ error: identity, reason: identity }),
);

const stateOf = ({ acceptors, outcome }) =>
  pipe(
    acceptors,
    find(({ matches }) => matches(outcome)),
    get("state", "RETRY"),
  );

const check = pipe(
  assign({ command: ({ Command, input }) => new Command(input) }),
  assign({ outcome: sendCommand }),
  assign({ state: stateOf, reason: get("outcome.reason") }),
);

const statusOf = (reason) =>
  reason.$response?.statusCode ?? reason.$metadata?.httpStatusCode;

// "403: Access Denied", the key of the answers that the waiter counts
const messageOf = switchCase(
  not(statusOf),
  ({ message = "Unknown" }) => String(message),
  or(get("$response"), get("message")),
  (reason) => `${statusOf(reason)}: ${reason.message}`,
  (reason) => `${statusOf(reason)}: OK`,
);

const countReason = ({ observedResponses, reason }) =>
  pipe(reason, messageOf, (message) => {
    observedResponses[message] = (observedResponses[message] ?? 0) + 1;
  });

// A random time, up to twice as long after each attempt.
const randomDelay = ({ minDelay, maxDelay, attempts }) =>
  minDelay +
  Math.random() *
    (Math.min(minDelay * 2 ** (attempts - 1), maxDelay) - minDelay);

const timeLeft = ({ until }) => until - Date.now();

// The AWS SDK sends the operation without a pause during the last 500 ms. Here, one
// attempt is made before them.
const lastDelay = switchCase(
  gt(get("left"), 500),
  ({ left }) => left - 500,
  Infinity,
);

const delayOf = pipe(
  all({ random: randomDelay, left: timeLeft }),
  switchCase(gt(get("random"), get("left")), lastDelay, get("random")),
);

const wait = ({ delay, signal }) => sleep(delay, undefined, { signal });

const again = pipe(
  assign({ delay: delayOf, left: timeLeft }),
  switchCase(
    gt(get("delay"), get("left")),
    all({
      state: () => "TIMEOUT",
      observedResponses: get("observedResponses"),
    }),
    pipe(
      tap(wait),
      assign({ attempts: ({ attempts }) => attempts + 1 }),
      // eslint-disable-next-line riocuru/no-passthrough-wrapper -- poll is defined below.
      (context) => poll(context),
    ),
  ),
);

const finish = all({
  state: get("state"),
  reason: get("reason"),
  final: get("reason"),
  observedResponses: get("observedResponses"),
});

const poll = pipe(
  check,
  tap(countReason),
  switchCase(eq(get("state"), "RETRY"), again, finish),
);

// The rules for the options, with the messages of the AWS SDK
const mustBePositive = (name) => [
  lte(get(name), 0),
  () => `WaiterConfiguration.${name} must be greater than 0`,
];

const mustBeGreater = ({ name, isWrong }) => [
  isWrong,
  (options) =>
    `WaiterConfiguration.${name} [${options[name]}] must be greater than` +
    ` WaiterConfiguration.minDelay [${options.minDelay}] for this waiter`,
];

const RULES = [
  mustBePositive("maxWaitTime"),
  mustBePositive("minDelay"),
  mustBePositive("maxDelay"),
  mustBeGreater({
    name: "maxWaitTime",
    isWrong: lte(get("maxWaitTime"), get("minDelay")),
  }),
  mustBeGreater({
    name: "maxDelay",
    isWrong: lt(get("maxDelay"), get("minDelay")),
  }),
];

const validate = (options) =>
  pipe(
    RULES,
    find(([isWrong]) => isWrong(options)),
    when(Boolean, ([, toMessage]) => reject(new Error(toMessage(options)))),
  );

// The signals of the caller, and the one of the waiter, which stops it at its end
const signalOf = pipe(
  all([
    get("abortSignal"),
    get("abortController.signal"),
    get("ending.signal"),
  ]),
  filter(Boolean),
  map(toSignal),
  // eslint-disable-next-line riocuru/prefer-curried-method -- A method of the platform.
  (signals) => AbortSignal.any(signals),
);

const waitForAbort = ({ signal }) =>
  new Promise((resolve) => {
    signal.addEventListener("abort", () => resolve({ state: "ABORTED" }), {
      once: true,
    });
  });

const pollUntilAborted = (context) =>
  // Not in a stage, which would wait for both.
  Promise.race([waitForAbort(context), poll(context)]);

// Node.js keeps a signal which has a listener as long as the ones of the caller: without
// the end, each waiter would stay in memory.
const run = pipe(
  assign({ ending: () => new AbortController() }),
  assign({ signal: signalOf }),
  tryCatch(
    switchCase(get("signal.aborted"), { state: "ABORTED" }, pollUntilAborted),
    undefined,
    ({ ending }) => ending.abort(),
  ),
);

// waitForBucketExists gives { state, reason, observedResponses }, even after a failure.
export const createWaiter =
  ({ Command, acceptors, ...defaults }) =>
  // eslint-disable-next-line riocuru/no-multiple-params -- The API of the AWS SDK.
  (options, input) =>
    pipe(
      { ...defaults, ...options },
      tap(validate),
      ({ minDelay, maxDelay, maxWaitTime, ...options }) => ({
        ...options,
        Command,
        input,
        acceptors: acceptors.map(toAcceptor),
        minDelay: minDelay * 1000,
        maxDelay: maxDelay * 1000,
        until: Date.now() + maxWaitTime * 1000,
        attempts: 1,
        observedResponses: {},
      }),
      run,
    );

const REASONS = {
  ABORTED: { name: "AbortError", reason: "Request was aborted" },
  TIMEOUT: { name: "TimeoutError", reason: "Waiter has timed out" },
};

// As in the AWS SDK, an object is only written once.
const writeOnce =
  (seen = new WeakSet()) =>
  // eslint-disable-next-line riocuru/no-multiple-params -- The replacer of JSON.stringify.
  (key, value) =>
    pipe(
      value,
      when(
        isObject,
        switchCase(
          (object) => seen.has(object),
          "[Circular]",
          tap((object) => {
            seen.add(object);
          }),
        ),
      ),
    );

const toError = (result) =>
  pipe(
    REASONS,
    get([result.state], { name: "Error", reason: result.reason }),
    ({ name, reason }) =>
      Object.assign(
        new Error(JSON.stringify({ ...result, reason }, writeOnce())),
        { name },
      ),
  );

// waitUntilBucketExists rejects after a failure.
// eslint-disable-next-line riocuru/no-redundant-pipe-forward -- A pipeline, not a call.
export const orFail = (waitFor) =>
  pipe(waitFor, unless(eq(get("state"), "SUCCESS"), pipe(toError, reject)));
