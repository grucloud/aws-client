import { once } from "node:events";
import http from "node:http";
import assert from "node:assert/strict";
import { PassThrough, Readable } from "node:stream";
import { test } from "node:test";
import {
  all,
  assign,
  callProp,
  forEach,
  get,
  identity,
  map,
  noop,
  objOf,
  pick,
  pipe,
  set,
  tap,
  tryCatch,
} from "riocuru";
import {
  LambdaClient,
  InvokeCommand,
  GetFunctionCommand,
} from "@grucloud/aws-client-lambda/v3";
import {
  S3Client,
  GetObjectCommand,
  HeadObjectCommand,
} from "@grucloud/aws-client-s3/v3";
import { NodeHttpHandler } from "@grucloud/node-http-handler";
import { config, expect } from "../../test/mock.js";
import { toErrorInfo } from "../v3Retry.js";
import { delayOf } from "../v3RetryStrategy.js";

const TIMEOUT = { timeout: 5e3 };

const options = (reply) => ({
  ...config,
  endpoint: "https://localhost",
  forcePathStyle: true,
  maxAttempts: 2,
  requestHandler: { handle: pipe(() => Promise.try(reply), objOf("response")) },
});

const send = (command) => callProp("send", command);

const object = { Bucket: "test-bucket", Key: "example" };

const answer = pipe(
  (fields) => () => ({ statusCode: 200, headers: {}, ...fields }),
  options,
);

const payloadOf = pipe(
  objOf("body"),
  answer,
  (config) => new LambdaClient(config),
  send(new InvokeCommand({ FunctionName: "example" })),
  get("Payload"),
  Array.from,
);

test("Lambda Invoke preserves the raw bytes from a request handler", () =>
  pipe(
    [0, 65, 255],
    Buffer.from,
    (bytes) => [bytes, new Blob([bytes]), Readable.from([bytes])],
    map(payloadOf),
    forEach(expect([0, 65, 255])),
  ));

const getBody = pipe(
  objOf("body"),
  answer,
  (config) => new S3Client(config),
  send(new GetObjectCommand(object)),
  get("Body"),
);

const startAnswer = pipe(
  () => new PassThrough(),
  tap(callProp("write", "first")),
  all({ source: identity, body: getBody }),
);

// The answer ends once GetObject has returned: a client which waits for it times out.
test("S3 GetObject exposes the body before the response ends", TIMEOUT, () =>
  pipe(
    {},
    startAnswer,
    tap(({ source }) => source.end("last")),
    ({ body }) => body.transformToString(),
    expect("firstlast"),
  ),
);

test("S3 GetObject gives an empty Body for an answer without body", () =>
  pipe(
    {},
    () => undefined,
    getBody,
    callProp("transformToString"),
    expect(""),
  ));

const readText = pipe(() => ["text"], Readable.from, getBody);

test("S3 GetObject reads its Body once", () =>
  pipe(
    {},
    readText,
    tap(pipe(callProp("transformToString"), expect("text"))),
    tap((body) => assert.rejects(() => body.transformToString(), /already/)),
    (body) => assert.throws(() => body.transformToWebStream(), /already/),
  ));

test("S3 GetObject has no web stream of a Body in use", () =>
  pipe({}, readText, tap(callProp("resume")), (body) =>
    assert.throws(() => body.transformToWebStream(), /consumed/),
  ));

test(
  "S3 GetObject gives the error of a cut answer to its reader",
  TIMEOUT,
  () =>
    pipe(
      {},
      startAnswer,
      tap(({ source }) => source.once("error", noop)),
      tap(({ source }) => source.destroy(new Error("cut"))),
      ({ body }) => assert.rejects(() => body.transformToString(), /cut/),
    ),
);

const waitFor = (event) => (emitter) => once(emitter, event);

const LARGE = "x".repeat(1e5);

const listen = callProp("listen", 0, "127.0.0.1");

// Starts a large answer, and gives it to onAnswer
const startServer = pipe(
  assign({
    server: ({ onAnswer }) =>
      http.createServer((...[, response]) =>
        pipe(response, tap(callProp("write", LARGE)), onAnswer),
      ),
  }),
  tap(({ context, server }) => context.after(() => server.close())),
  get("server"),
  tap(pipe(listen, waitFor("listening"))),
  (server) => `http://127.0.0.1:${server.address().port}`,
);

const getFrom = pipe(
  (options) => new S3Client({ ...config, ...options }),
  send(new GetObjectCommand(object)),
  get("Body"),
);

// Resolves when the server sees the end of the connection
const destroyUnread = pipe(
  assign({ closed: () => Promise.withResolvers() }),
  assign({
    onAnswer: ({ closed }) => callProp("once", "close", closed.resolve),
  }),
  assign({ endpoint: startServer }),
  tap(pipe(pick(["endpoint", "requestHandler"]), getFrom, callProp("destroy"))),
  get("closed.promise"),
);

test(
  "S3 GetObject closes the connection when its Body is destroyed unread",
  TIMEOUT,
  (context) =>
    pipe(
      [() => undefined, () => new NodeHttpHandler()],
      map((create) => ({ context, requestHandler: create() })),
      forEach(destroyUnread),
    ),
);

const cut = (response) => setImmediate(() => response.destroy());

test(
  "S3 GetObject names the error of a cut connection as Node.js does",
  TIMEOUT,
  (context) =>
    pipe(
      { context, onAnswer: cut },
      startServer,
      objOf("endpoint"),
      getFrom,
      tryCatch(callProp("transformToString"), get("code")),
      expect("ECONNRESET"),
    ),
);

test("Lambda waits for Retry-After before retrying a throttled request", () =>
  pipe(
    {},
    () => [
      {
        statusCode: 429,
        headers: {
          "retry-after": "1",
          "x-amzn-errortype": "TooManyRequestsException",
        },
        body: Readable.from(['{"message":"slow"}']),
      },
      { statusCode: 200, headers: {}, body: Readable.from(["{}"]) },
    ],
    (responses) => options(() => responses.shift()),
    (config) => new LambdaClient(config),
    send(new GetFunctionCommand({ FunctionName: "example" })),
    get("$metadata"),
    tap(({ attempts }) => assert.equal(attempts, 2)),
    ({ totalRetryDelay }) =>
      // The second starts with the answer: some milliseconds are already over.
      assert.ok(
        totalRetryDelay > 900,
        `Retry-After was 1s, got ${totalRetryDelay}ms`,
      ),
  ));

const delayAfter = pipe(
  objOf("error"),
  toErrorInfo,
  objOf("info"),
  set("base", 0),
  set("count", 0),
  delayOf,
);

const delayFor = pipe(objOf("headers"), objOf("$response"), delayAfter);

test("the delay asked by the service is at most 5 seconds more than ours", (context) =>
  pipe(
    [
      { "retry-after": "0.5" },
      { "retry-after": "60" },
      { "retry-after": "Fri, 01 Jan 2100 00:00:00 GMT" },
      { "retry-after": "Thu, 01 Jan 1970 00:00:00 GMT" },
      { "retry-after": "soon" },
      { "x-amz-retry-after": "1500", "retry-after": "60" },
      {},
    ],
    tap(() => context.mock.timers.enable({ apis: ["Date"] })),
    map(delayFor),
    expect([500, 5000, 5000, 0, 0, 1500, 0]),
  ));

test("a network error has no delay asked by the service", () =>
  pipe({}, delayAfter, expect(0)));

const expiresOf = pipe(
  objOf("expires"),
  objOf("headers"),
  answer,
  (config) => new S3Client(config),
  send(new HeadObjectCommand(object)),
  get("Expires"),
);

test("S3 HeadObject preserves an Expires date at the Unix epoch", () =>
  pipe("Thu, 01 Jan 1970 00:00:00 GMT", expiresOf, expect(new Date(0))));

test("S3 HeadObject has no Expires when it is not an HTTP date", () =>
  pipe(
    ["0", "-1", "2030-01-01", "Thu, 99 Jan 1970 00:00:00 GMT"],
    map(expiresOf),
    expect([undefined, undefined, undefined, undefined]),
  ));
