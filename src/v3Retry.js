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
  or,
  pick,
  pipe,
  reject,
  switchCase,
  tap,
  tryCatch,
  when,
} from "riocuru";
import { abortError, raceAbort, sleep } from "./signal.js";

// Sends a request again after some errors. The strategy decides, as in the AWS SDK.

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

const isServerError = and(
  gte(get("$metadata.httpStatusCode"), 500),
  lt(get("$metadata.httpStatusCode"), 600),
);

const errorType = switchCase(
  isThrottling,
  "THROTTLING",
  isTransient,
  "TRANSIENT",
  isServerError,
  "SERVER_ERROR",
  "CLIENT_ERROR",
);

// "2" seconds, or a date of the clock of AWS
const fromRetryAfter = ({ text, now }) =>
  pipe(
    text,
    switchCase(
      callProp("match", /^\d+(\.\d+)?$/),
      (seconds) => seconds * 1000,
      (date) => Date.parse(date) - now(),
    ),
  );

// The time that the service asks to wait, in ms
const askedDelay = switchCase(
  get(["headers", "x-amz-retry-after"]),
  pipe(get(["headers", "x-amz-retry-after"]), Number),
  get(["headers", "retry-after"]),
  pipe(
    all({
      text: get(["headers", "retry-after"]),
      now:
        ({ now }) =>
        () =>
          now(),
    }),
    fromRetryAfter,
  ),
  NaN,
);

const hintOf = pipe(
  all({
    headers: get("error.$response.headers", {}),
    now:
      ({ now = Date.now }) =>
      () =>
        now(),
  }),
  askedDelay,
  switchCase(Number.isNaN, undefined, (delay) => new Date(Date.now() + delay)),
);

// { error, now } => what a strategy gets
export const toErrorInfo = all({
  error: get("error"),
  errorType: pipe(get("error"), errorType),
  retryAfterHint: hintOf,
});

const setMetadata = ({ error, attempts, totalRetryDelay }) => {
  error.$metadata = { ...error.$metadata, attempts, totalRetryDelay };
};

const fail = pipe(tap(setMetadata), get("error"), reject);

const isAbort = and(
  get("signal.aborted"),
  eq(get("refusal.name"), "AbortError"),
);

// The strategy refuses to try again, or the signal stops its wait.
const giveUp = switchCase(isAbort, pipe(abortError, reject), fail);

const renewToken = ({ strategy, token, signal, ...context }) =>
  raceAbort({
    signal,
    call: () =>
      strategy.refreshRetryTokenForRetry(token, toErrorInfo(context), {
        signal,
      }),
  });

const delayOf = ({ token }) =>
  token.getRetryDelay() + (token.$retryLog?.acquisitionDelay ?? 0);

const tryAgain = pipe(
  tryCatch(assign({ token: renewToken }), (refusal, context) =>
    giveUp({ ...context, refusal }),
  ),
  assign({
    attempts: ({ token }) => token.getRetryCount() + 1,
    totalRetryDelay: (context) => context.totalRetryDelay + delayOf(context),
  }),
  tap(
    pipe(
      all({
        delay: ({ token }) => token.getRetryDelay(),
        signal: get("signal"),
      }),
      sleep,
    ),
  ),
  // eslint-disable-next-line riocuru/no-passthrough-wrapper -- attempt is defined below.
  (options) => attempt(options),
);

// A stream is read once.
const onError = switchCase(
  or(get("isStream"), get("signal.aborted")),
  fail,
  tryAgain,
);

const succeed = ({ attempts, totalRetryDelay }) =>
  assign({
    $metadata: ({ $metadata }) => ({ ...$metadata, attempts, totalRetryDelay }),
  });

const attempt = tryCatch(
  ({ send, strategy, token, ...options }) =>
    pipe(
      options,
      pick(["attempts"]),
      send,
      tap(() => strategy.recordSuccess(token)),
      succeed(options),
    ),
  (error, options) => onError({ ...options, error }),
);

const firstToken = ({ strategy, signal }) =>
  raceAbort({
    signal,
    call: () => strategy.acquireInitialRetryToken("", { signal }),
  });

// { send, strategy, signal, isStream, now } => the output of send, with the number of attempts
export const withRetries = pipe(
  assign({
    token: firstToken,
    attempts: () => 1,
    totalRetryDelay: () => 0,
  }),
  attempt,
);
