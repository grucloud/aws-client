import { setTimeout as wait } from "node:timers/promises";
import {
  and,
  assign,
  eq,
  get,
  isIn,
  lt,
  not,
  or,
  pipe,
  reject,
  switchCase,
  tap,
  tryCatch,
} from "riocuru";

// The standard mode of the AWS SDK, without its quota of retries

const isThrottling = or(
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

const canRetry = and(
  lt(get("attempts"), get("maxAttempts")),
  not(get("signal.aborted")),
  pipe(get("error"), or(isThrottling, isTransient)),
);

const LONGEST = 20e3;

const baseDelay = pipe(get("error"), switchCase(isThrottling, 500, 100));

// A random time, up to twice as long after each attempt
const randomDelay = ({ base, attempts }) =>
  Math.floor(Math.random() * Math.min(base * 2 ** (attempts - 1), LONGEST));

const setMetadata = ({ error, attempts, totalRetryDelay }) => {
  error.$metadata = { ...error.$metadata, attempts, totalRetryDelay };
};

const tryAgain = pipe(
  assign({ base: baseDelay }),
  assign({ delay: randomDelay }),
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
  ({ send, ...options }) => pipe({}, send, succeed(options)),
  (error, options) => onError({ ...options, error }),
);

// { send, maxAttempts, signal } => the output of send, with the number of attempts
export const withRetries = pipe(
  assign({ attempts: () => 1, totalRetryDelay: () => 0 }),
  attempt,
);
