import { setTimeout as wait } from "node:timers/promises";
import {
  all,
  and,
  assign,
  callProp,
  eq,
  get,
  gte,
  isIn,
  lt,
  not,
  or,
  pipe,
  reject,
  switchCase,
  tap,
  tryCatch,
  when,
} from "riocuru";

// The standard mode of the AWS SDK

const isThrottling = or(
  get("$retryable.throttling"),
  eq(get("$metadata.httpStatusCode"), 429),
  pipe(
    get("name"),
    isIn([
      "BandwidthLimitExceeded",
      "EC2ThrottledException",
      "LimitExceededException",
      "PriorRequestNotComplete",
      "ProvisionedThroughputExceededException",
      "RequestLimitExceeded",
      "RequestThrottled",
      "RequestThrottledException",
      "SlowDown",
      "ThrottledException",
      "Throttling",
      "ThrottlingException",
      "TooManyRequestsException",
      "TransactionInProgressException",
    ]),
  ),
);

const isTransient = or(
  get("$retryable"),
  get("$metadata.clockSkewCorrected"),
  get("$metadata.credentialsInvalidated"),
  pipe(get("$metadata.httpStatusCode"), isIn([500, 502, 503, 504])),
  pipe(
    get("name"),
    isIn(["TimeoutError", "RequestTimeout", "RequestTimeoutException"]),
  ),
  pipe(
    get("code"),
    isIn([
      "ECONNRESET",
      "ECONNREFUSED",
      "EPIPE",
      "ETIMEDOUT",
      "EHOSTUNREACH",
      "ENETUNREACH",
      "ENOTFOUND",
      "EAI_AGAIN",
    ]),
  ),
);

// When a service is down, a client which tries everything again makes it worse: each
// attempt takes from the quota of the client, and each success gives back.
const QUOTA = 500;

export const createQuota = () => ({ capacity: QUOTA });

const costOf = pipe(get("error"), switchCase(isThrottling, 5, 14));

const hasQuota = gte(get("quota.capacity"), costOf);

const spend = tap(({ quota, cost }) => {
  quota.capacity -= cost;
});

const giveBack = ({ quota, cost = 1 }) => {
  quota.capacity = Math.min(QUOTA, quota.capacity + cost);
};

const canRetry = and(
  lt(get("attempts"), get("maxAttempts")),
  not(get("signal.aborted")),
  pipe(get("error"), or(isThrottling, isTransient)),
  hasQuota,
);

const LONGEST = 20e3;

const baseOf = switchCase(
  pipe(get("error"), isThrottling),
  1e3,
  get("baseDelay", 50),
);

// A random time, up to twice as long after each attempt
const randomDelay = ({ base, attempts }) =>
  Math.floor(Math.random() * Math.min(base * 2 ** (attempts - 1), LONGEST));

// "2" seconds, or a date
const fromRetryAfter = switchCase(
  callProp("match", /^\d+(\.\d+)?$/),
  (seconds) => seconds * 1000,
  (date) => Date.parse(date) - Date.now(),
);

// The time that the service asks to wait, in ms
const askedDelay = pipe(
  get("error.$response.headers", {}),
  switchCase(
    get("x-amz-retry-after"),
    pipe(get("x-amz-retry-after"), Number),
    get("retry-after"),
    pipe(get("retry-after"), fromRetryAfter),
    0,
  ),
  when(Number.isNaN, 0),
);

const LONGEST_EXTRA = 5e3;

// The AWS SDK waits as long as the service asks, up to 5 seconds more than its own delay.
export const delayOf = pipe(
  all({ random: randomDelay, asked: askedDelay }),
  ({ random, asked }) =>
    Math.max(random, Math.min(asked, random + LONGEST_EXTRA)),
);

const setMetadata = ({ error, attempts, totalRetryDelay }) => {
  error.$metadata = { ...error.$metadata, attempts, totalRetryDelay };
};

const tryAgain = pipe(
  assign({ base: baseOf, cost: costOf }),
  spend,
  assign({ delay: delayOf }),
  tap(({ delay, signal }) => wait(delay, undefined, { signal })),
  ({ delay, attempts, totalRetryDelay, ...options }) => ({
    ...options,
    attempts: attempts + 1,
    totalRetryDelay: totalRetryDelay + delay,
  }),
  // eslint-disable-next-line riocuru/no-passthrough-wrapper -- attempt is defined below.
  (options) => attempt(options),
);

const onError = switchCase(
  canRetry,
  tryAgain,
  pipe(tap(setMetadata), get("error"), reject),
);

const succeed = ({ attempts, totalRetryDelay }) =>
  assign({
    $metadata: ({ $metadata }) => ({ ...$metadata, attempts, totalRetryDelay }),
  });

const attempt = tryCatch(
  ({ send, ...options }) =>
    pipe(
      {},
      send,
      tap(() => giveBack(options)),
      succeed(options),
    ),
  (error, options) => onError({ ...options, error }),
);

// { send, maxAttempts, signal, quota, baseDelay } => the output of send, with the number of attempts
export const withRetries = pipe(
  assign({ attempts: () => 1, totalRetryDelay: () => 0 }),
  attempt,
);
