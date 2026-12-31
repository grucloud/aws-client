/* eslint-disable riocuru/no-multiple-params -- The API of the strategies of the AWS SDK. */
import { directory, setEnv } from "../../test/fakeAwsEnv.js";
import assert from "node:assert/strict";
import { join } from "node:path";
import { Readable } from "node:stream";
import { beforeEach, describe, test } from "node:test";
import {
  all,
  and,
  applyTo,
  assign,
  callProp,
  eq,
  first,
  forEach,
  get,
  gte,
  identity,
  isFunction,
  lt,
  lte,
  map,
  objOf,
  omit,
  pick,
  pipe,
  pluck,
  set,
  size,
  switchCase,
  tap,
  tryCatch,
  uniq,
  when,
  match,
  startsWith,
} from "riocuru";
import {
  ConfiguredRetryStrategy,
  DefaultRateLimiter,
  StandardRetryStrategy,
} from "@smithy/core/retry";
import * as sdkDynamodb from "@aws-sdk/client-dynamodb";
import * as sdkS3 from "@aws-sdk/client-s3";
import * as sdkSns from "@aws-sdk/client-sns";
import * as dynamodb from "@grucloud/aws-client-dynamodb/v3";
import * as s3 from "@grucloud/aws-client-s3/v3";
import * as sns from "@grucloud/aws-client-sns/v3";
import { config, expect, withLibrary } from "../../test/mock.js";
import { createRateLimiter } from "../v3RateLimiter.js";

const VARIABLES = ["AWS_RETRY_MODE", "AWS_PROFILE"];

beforeEach(() =>
  pipe(
    VARIABLES,
    forEach((name) => Reflect.deleteProperty(process.env, name)),
  ),
);

const SNS = {
  libraries: [sns, sdkSns],
  name: "SNS",
  action: "ListTopics",
  input: {},
};

const toResponse = pipe(
  assign({
    headers: get("headers", {}),
    body: pipe(get("body", ""), (body) => [Buffer.from(body)], Readable.from),
  }),
  objOf("response"),
);

const OK = { statusCode: 200, body: "<ListTopicsResponse/>" };

const DOWN = { statusCode: 503, headers: { "retry-after": "0" } };

const signedNames = pipe(
  get("headers.authorization"),
  match(/SignedHeaders=([^,]+)/),
  get(1),
);

const describeRequest = all({
  id: get(["headers", "amz-sdk-invocation-id"]),
  attempt: get(["headers", "amz-sdk-request"]),
  isSigned: pipe(
    signedNames,
    startsWith("amz-sdk-invocation-id;amz-sdk-request;"),
  ),
});

const createHandler = ({ requests, answer }) => ({
  handle: pipe(
    describeRequest,
    tap((request) => {
      requests.push(request);
    }),
    () => requests.length,
    answer,
    toResponse,
  ),
});

const createClient = ({ library, name, options, requestHandler }) =>
  new library[name + "Client"]({ ...config, requestHandler, ...options });

const send = tryCatch(
  ({ client, library, action, input, sendOptions }) =>
    client.send(new library[action + "Command"](input), sendOptions),
  identity,
);

// { requests, outcome: the output or the error }
const observe = pipe(
  assign({ requests: () => [] }),
  assign({ requestHandler: createHandler }),
  assign({ client: createClient }),
  assign({ outcome: send }),
);

const observeBoth = ({ libraries, ...context }) =>
  pipe(libraries, map(pipe(withLibrary(context), observe)));

const alwaysDown = () => DOWN;

const okAt = (attempt) => switchCase(lte(attempt), OK, DOWN);

const firstThenOk = (first) => switchCase(eq(1), first, OK);

const HEADERS = [
  { ...SNS, attempts: 3 },
  { ...SNS, options: { maxAttempts: 2 }, attempts: 2 },
  {
    libraries: [dynamodb, sdkDynamodb],
    name: "DynamoDB",
    action: "ListTables",
    input: {},
    attempts: 4,
  },
  {
    libraries: [s3, sdkS3],
    name: "S3",
    action: "PutObject",
    input: { Bucket: "bucket", Key: "key", Body: "text" },
    attempts: 3,
  },
];

const sameHeaders = ({ attempts, ...context }) =>
  pipe(
    { answer: alwaysDown, ...context },
    observeBoth,
    map(
      pipe(
        get("requests"),
        all({
          ids: pipe(pluck("id"), uniq, size),
          isUuid: pipe(get("0.id"), (id) => /^[\da-f-]{36}$/.test(id)),
          requests: map(omit(["id"])),
        }),
      ),
    ),
    tap(([ours, theirs]) => assert.deepEqual(ours, theirs)),
    map(({ requests, ...result }) => ({
      ...result,
      attempts: requests.length,
    })),
    forEach(expect({ ids: 1, isUuid: true, attempts })),
  );

test("each attempt has the signed headers of the AWS SDK", () =>
  pipe(HEADERS, forEach(sameHeaders)));

const metadataOf = pipe(
  get("outcome.$metadata"),
  all({ attempts: get("attempts"), delay: get("totalRetryDelay") }),
);

// Keeps what a strategy gets, without what depends on the library
const spyOn = (strategy) =>
  pipe(
    { strategy, infos: [], tokens: [] },
    assign({
      retryStrategy: ({ infos, tokens }) => ({
        acquireInitialRetryToken: (scope) =>
          strategy.acquireInitialRetryToken(scope),
        refreshRetryTokenForRetry(token, info) {
          infos.push([info.errorType, info.error.name, token.getRetryCount()]);
          return strategy.refreshRetryTokenForRetry(token, info);
        },
        recordSuccess(token) {
          tokens.push(token.getRetryCount());
          strategy.recordSuccess(token);
        },
      }),
    }),
  );

const withStrategy =
  ({ create, answer }) =>
  (library) =>
    pipe(
      { answer, library },
      assign({ spy: pipe(create, spyOn) }),
      assign({
        metadata: ({ spy, ...context }) =>
          pipe(
            { ...SNS, ...context },
            set("options", { retryStrategy: spy.retryStrategy }),
            observe,
            metadataOf,
          ),
      }),
      all({
        metadata: get("metadata"),
        infos: get("spy.infos"),
        tokens: get("spy.tokens"),
      }),
    );

const STRATEGIES = [
  {
    name: "tries as often as it wants",
    create: () => new ConfiguredRetryStrategy(5, 2),
    answer: okAt(5),
    metadata: { attempts: 5, delay: 8 },
  },
  {
    name: "stops",
    create: () => new ConfiguredRetryStrategy(2, () => 3),
    answer: alwaysDown,
    metadata: { attempts: 2, delay: 3 },
  },
  {
    name: "gets the type of the error",
    create: () => new StandardRetryStrategy(3),
    answer: () => ({ statusCode: 501 }),
    metadata: { attempts: 1, delay: 0 },
  },
];

describe("a strategy of the AWS SDK", () =>
  pipe(
    STRATEGIES,
    forEach(({ name, metadata, ...options }) =>
      test(name, () =>
        pipe(
          SNS,
          get("libraries"),
          map(withStrategy(options)),
          tap(([ours, theirs]) => assert.deepEqual(ours, theirs)),
          get("0.metadata"),
          expect(metadata),
        ),
      ),
    ),
  ));

const sendWith = ({ options, ...context }) =>
  observe({
    ...SNS,
    answer: alwaysDown,
    ...context,
    options,
    library: sns,
  });

test("a strategy may give its delay to the client", () =>
  pipe(
    {
      retryStrategy: {
        acquireInitialRetryToken: () => ({ getRetryCount: () => 0 }),
        refreshRetryTokenForRetry: () => ({
          getRetryCount: () => 1,
          getRetryDelay: () => 5,
        }),
        recordSuccess: () => undefined,
      },
    },
    (options) => ({ options, answer: okAt(2) }),
    sendWith,
    metadataOf,
    expect({ attempts: 2, delay: 5 }),
  ));

test("a strategy without the functions is refused", () =>
  pipe(
    { options: { retryStrategy: { retry: () => undefined } } },
    sendWith,
    get("outcome"),
    pick(["name", "message"]),
    expect({
      name: "TypeError",
      message:
        "Expected a retryStrategy with the functions acquireInitialRetryToken, refreshRetryTokenForRetry, recordSuccess",
    }),
  ));

const withController = (toContext) =>
  pipe(() => new AbortController(), toContext, sendWith, get("outcome"));

const never = () => new Promise(() => undefined);

// A wait without end, which the signal stops once it has started
const waitAndAbort = (controller) =>
  pipe(
    tap(() => {
      setImmediate(() => controller.abort());
    }),
    never,
  );

const stopWait = (name) =>
  withController((controller) => ({
    options: {
      retryStrategy: {
        acquireInitialRetryToken: () => ({ getRetryCount: () => 0 }),
        refreshRetryTokenForRetry: () => undefined,
        recordSuccess: () => undefined,
        [name]: waitAndAbort(controller),
      },
    },
    sendOptions: { abortSignal: controller.signal },
  }));

test("a signal stops the wait of any strategy", () =>
  pipe(
    ["acquireInitialRetryToken", "refreshRetryTokenForRetry"],
    map((name) => stopWait(name)()),
    pluck("name"),
    expect(["AbortError", "AbortError"]),
  ));

const abortNow = (controller) => pipe(() => controller.abort(), never);

// [the signal, a wait without end], when the event of the signal comes too early
const NO_EVENT = [
  () => [AbortSignal.abort(), never],
  pipe(() => new AbortController(), all([get("signal"), abortNow])),
];

const stopFirstToken = ([abortSignal, acquireInitialRetryToken]) =>
  sendWith({
    options: {
      retryStrategy: {
        acquireInitialRetryToken,
        refreshRetryTokenForRetry: () => undefined,
        recordSuccess: () => undefined,
      },
    },
    sendOptions: { abortSignal },
  });

test("a signal aborted before the wait, or when it starts, stops it", () =>
  pipe(
    NO_EVENT,
    map(pipe(applyTo(), stopFirstToken)),
    pluck("outcome.name"),
    expect(["AbortError", "AbortError"]),
  ));

// The time starts with the answer: a slow computer does not abort the request instead of the wait.
const downThenAbort = (controller) =>
  pipe(
    tap(() => {
      setTimeout(() => controller.abort(), 200);
    }),
    () => DOWN,
    set("headers", { "retry-after": "4" }),
  );

const stopOurWait = withController((controller) => ({
  answer: downThenAbort(controller),
  sendOptions: { abortSignal: controller.signal },
}));

test("a signal stops the wait of our strategy", () =>
  pipe(
    {},
    stopOurWait,
    pick(["name", "message"]),
    expect({
      name: "AbortError",
      message: "Request aborted",
    }),
  ));

const inFile = (name) => ({
  AWS_CONFIG_FILE: join(directory, "fixtures", "v3-config"),
  AWS_PROFILE: name,
});

const MODES = [
  ["the default", {}, {}, "standard"],
  ["the code", {}, { retryMode: "adaptive" }, "adaptive"],
  ["a function", {}, { retryMode: () => "adaptive" }, "adaptive"],
  ["the environment", { AWS_RETRY_MODE: "adaptive" }, {}, "adaptive"],
  ["the profile", inFile("adaptive"), {}, "adaptive"],
];

const readMode =
  (options) =>
  ({ SNSClient }) =>
    pipe(
      { ...config, ...options },
      (options) => new SNSClient(options).config,
      all({
        mode: pipe(get("retryMode"), when(isFunction, applyTo())),
        strategy: pipe(callProp("retryStrategy"), get("mode")),
      }),
    );

describe("the mode of the retries comes from", () =>
  pipe(
    MODES,
    forEach(([name, env, options, mode]) =>
      test(name, () =>
        pipe(
          env,
          setEnv,
          () => SNS.libraries,
          map(readMode(options)),
          forEach(expect({ mode, strategy: mode })),
        ),
      ),
    ),
  ));

// The time only moves with the pauses and the requests: both limiters see the same one.
const pauseWith = ({ pauses, move }) =>
  pipe(
    get("delay"),
    tap((delay) => {
      pauses.push(delay);
    }),
    move,
  );

const createOurs = pipe(pauseWith, objOf("pause"), createRateLimiter);

const setTheirTimer = (timer) => {
  DefaultRateLimiter.setTimeoutFn = timer;
};

const updateRate = (limiter) => (info) => limiter.updateClientSendingRate(info);

const createTheirs = pipe(
  pauseWith,
  (pause) => (resolve, delay) => pipe({ delay }, pause, resolve),
  setTheirTimer,
  () => new DefaultRateLimiter(),
  (limiter) => ({
    take: () => limiter.getSendToken(),
    update: pipe(
      switchCase(get("isThrottled"), "THROTTLING", "TRANSIENT"),
      objOf("errorType"),
      updateRate(limiter),
    ),
  }),
);

// 300 requests of 20 ms: some of them are refused, between the 40th and the 60th.
const REFUSED = [42, 45, 48, 51, 54, 57];

const STEPS = Array.from({ length: 300 }, (_, index) => ({
  isThrottled: REFUSED.includes(index),
}));

const START = 1.7e12;

const createTime = (timers) =>
  pipe(
    { now: START },
    tap(({ now }) => {
      timers.enable({ apis: ["Date"], now });
    }),
    (time) =>
      tap((delay) => {
        time.now += delay;
        timers.setTime(Math.floor(time.now));
      }),
  );

const request =
  ({ limiter, move }) =>
  (answer) =>
    pipe(
      {},
      limiter.take,
      () => 20,
      move,
      () => answer,
      limiter.update,
    );

const pausesOf = (timers) => (create) =>
  pipe(
    { timers, pauses: [] },
    assign({ move: pipe(get("timers"), createTime) }),
    assign({ limiter: create }),
    tap((context) => pipe(STEPS, map.series(request(context)))),
    tap(() => timers.reset()),
    get("pauses"),
  );

test("the adaptive mode waits as long as the one of the AWS SDK", (context) =>
  pipe(
    [createOurs, createTheirs],
    tap(() => context.after(() => setTheirTimer(setTimeout))),
    map.series(pausesOf(context.mock.timers)),
    tap(([ours, theirs]) => assert.deepEqual(ours, theirs)),
    first,
    size,
    lt(50),
    expect(true),
  ));

const TOO_MANY = { statusCode: 429, headers: { "retry-after": "0" } };

const ADAPTIVE = [
  { library: sns, options: { retryMode: "adaptive" } },
  { library: sdkSns, options: { retryMode: "adaptive" } },
];

const durationOf = pipe(
  assign({ start: () => performance.now() }),
  assign({ metadata: pipe(observe, metadataOf) }),
  ({ start, metadata: { attempts } }) => ({
    attempts,
    duration: performance.now() - start,
  }),
);

// The first request sees no limit; after the refused one there is one request each 0.9 to 2 seconds.
test("the adaptive mode slows down after a refused request", () =>
  pipe(
    ADAPTIVE,
    map((context) => ({ ...SNS, ...context, answer: firstThenOk(TOO_MANY) })),
    map(durationOf),
    map(assign({ isSlow: pipe(get("duration"), lt(800)) })),
    forEach(
      pipe(pick(["attempts", "isSlow"]), expect({ attempts: 2, isSlow: true })),
    ),
  ));

const HOUR = 3600e3;

// AWS is one hour ahead, and asks to wait for two seconds, without the milliseconds.
const busyUntil = (date) => ({
  statusCode: 503,
  headers: {
    date: new Date(date).toUTCString(),
    "retry-after": new Date(date + 2000).toUTCString(),
  },
});

const sentAhead = pipe(
  ({ ahead }) => Date.now() + ahead,
  busyUntil,
  firstThenOk,
  objOf("answer"),
  sendWith,
  metadataOf,
);

test("a date of Retry-After is one of the clock of AWS", () =>
  pipe(
    { ahead: HOUR },
    sentAhead,
    tap(pipe(get("attempts"), expect(2))),
    get("delay"),
    and(lt(500), gte(3000)),
    expect(true),
  ));
