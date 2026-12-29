import assert from "node:assert/strict";
import { once } from "node:events";
import http2 from "node:http2";
import { Readable } from "node:stream";
import { text } from "node:stream/consumers";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import {
  all,
  assign,
  callProp,
  forEach,
  get,
  identity,
  map,
  noop,
  omit,
  pick,
  pipe,
  pluck,
  tap,
  tryCatch,
} from "riocuru";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { NodeHttp2Handler as SmithyHandler } from "@smithy/node-http-handler";
import { NodeHttp2Handler } from "@grucloud/node-http-handler";
import { config, expect } from "../../test/mock.js";
import { answer, createCertificate, start } from "./setup.js";

const HANDLERS = [NodeHttp2Handler, SmithyHandler];

const answerWith = (listener) => () =>
  http2.createServer((request, response) =>
    pipe({ request, response }, tryCatch(listener, noop)),
  );

const echo = answerWith(({ request, response }) =>
  pipe(
    request,
    all({
      method: get("method"),
      url: get("url"),
      headers: pipe(get("headers"), omit([":authority"])),
      body: text,
    }),
    JSON.stringify,
    (body) => {
      response.writeHead(200, { "x-reply": ["1", "2"], date: "now" });
      response.end(body);
    },
  ),
);

const withHandler = ({ Handler = NodeHttp2Handler, ...options } = {}) =>
  assign({
    handler: ({ t }) =>
      pipe(
        () => new Handler(options),
        tap((handler) => t.after(() => handler.destroy())),
      )(),
  });

const toRequest = pipe(
  ({ url }) => new URL(url),
  pick(["protocol", "hostname", "port"]),
  assign({ method: "GET", path: "/", headers: () => ({}) }),
);

const handle =
  ({ request, options } = {}) =>
  (context) =>
    context.handler.handle({ ...toRequest(context), ...request }, options);

const readBody = pipe(get("response.body"), text);

const REQUESTS = {
  "a GET": {},
  "a path with a query": { path: "/a%20b", query: { one: "1", b: ["x", "y"] } },
  "a text": { method: "POST", headers: { "x-test": "1" }, body: "é" },
  bytes: { method: "PUT", body: new Uint8Array([97, 98]) },
  "a body after 100-continue": {
    method: "PUT",
    headers: { expect: "100-continue" },
    body: "abc",
  },
};

const outcome = (request) => (context) => (Handler) =>
  pipe(
    context,
    withHandler({ Handler }),
    handle({ request }),
    all({
      status: get("response.statusCode"),
      headers: get("response.headers"),
      body: pipe(readBody, JSON.parse),
    }),
  );

pipe(
  REQUESTS,
  Object.entries,
  forEach(([name, request]) =>
    test(
      `HTTP/2 sends ${name} as the AWS SDK does`,
      pipe(start(echo), (context) =>
        pipe(
          HANDLERS,
          map(outcome(request)(context)),
          tap(([actual, expected]) => assert.deepEqual(actual, expected)),
          pluck("status"),
          expect([200, 200]),
        ),
      ),
    ),
  ),
);

const sendAuthority = pipe(
  all({ response: get("response"), authority: get("request.authority") }),
  ({ response, authority }) => response.end(authority),
);

const CREDENTIALS = [{ username: "a" }, { password: "b" }];

test(
  "HTTP/2 sends the user and the password of the address",
  pipe(start(answerWith(sendAuthority)), (context) =>
    pipe(
      CREDENTIALS,
      forEach((request) =>
        pipe(
          HANDLERS,
          map((Handler) =>
            pipe(
              context,
              withHandler({ Handler }),
              handle({ request }),
              readBody,
            ),
          ),
          ([actual, expected]) => assert.equal(actual, expected),
        ),
      ),
    ),
  ),
);

const slow = answerWith(({ response }) =>
  setTimeout(() => response.end("ok"), 100),
);

const together = (count) =>
  pipe((context) => Array(count).fill(context), map(pipe(handle(), readBody)));

const SESSIONS = [
  { options: {}, sessions: 1 },
  { options: { maxConcurrentStreams: 2 }, sessions: 2 },
  { options: { disableConcurrentStreams: true }, sessions: 4 },
];

const connectionsWith = ({ Handler, options }) =>
  pipe(
    withHandler({ Handler, ...options }),
    tap(({ onConnection }) => onConnection.mock.resetCalls()),
    tap(together(4)),
    ({ onConnection }) => onConnection.mock.callCount(),
  );

SESSIONS.forEach(({ options, sessions }) =>
  test(
    `HTTP/2 opens ${sessions} sessions for 4 requests with ${JSON.stringify(options)}`,
    pipe(start(slow), (context) =>
      pipe(
        HANDLERS,
        map.series((Handler) =>
          pipe(context, connectionsWith({ Handler, options })),
        ),
        expect([sessions, sessions]),
      ),
    ),
  ),
);

test(
  "HTTP/2 uses a session again, but not the one which is closed",
  pipe(
    start(slow),
    withHandler(),
    tap(together(1)),
    tap(together(1)),
    tap(({ onConnection }) => assert.equal(onConnection.mock.callCount(), 1)),
    tap(({ handler }) => handler.destroy()),
    tap(together(1)),
    ({ onConnection }) => assert.equal(onConnection.mock.callCount(), 2),
  ),
);

test(
  "HTTP/2 has its own session for a stream of events",
  pipe(
    start(slow),
    withHandler(),
    tap(
      all({
        events: pipe(handle({ options: { isEventStream: true } }), readBody),
        other: pipe(handle(), readBody),
      }),
    ),
    ({ onConnection }) => assert.equal(onConnection.mock.callCount(), 2),
  ),
);

const pause = () => delay(20);

const goAway = () =>
  http2
    .createServer((...[, response]) => response.end("ok"))
    .on("session", (session) => session.once("stream", () => session.goaway()));

test(
  "HTTP/2 leaves a session that the server ends",
  pipe(
    start(goAway),
    withHandler(),
    tap(together(1)),
    tap(pause),
    together(1),
    expect(["ok"]),
  ),
);

const silent = answerWith(noop);

test(
  "HTTP/2 rejects after requestTimeout, as the AWS SDK",
  pipe(start(silent), (context) =>
    pipe(
      HANDLERS,
      map((Handler) =>
        pipe(
          context,
          withHandler({ Handler, requestTimeout: 50 }),
          tryCatch(handle(), pick(["name", "message"])),
        ),
      ),
      forEach(
        expect({
          name: "TimeoutError",
          message: "Stream timed out because of no activity for 50 ms",
        }),
      ),
    ),
  ),
);

test(
  "HTTP/2 uses defaultSocketTimeout without a stream or session limit",
  pipe(
    start(slow),
    withHandler({ defaultSocketTimeout: 30 }),
    tryCatch(handle(), get("name")),
    expect("TimeoutError"),
  ),
);

test(
  "HTTP/2 keeps an explicit zero sessionTimeout ahead of the default",
  pipe(
    start(slow),
    withHandler({ defaultSocketTimeout: 30, sessionTimeout: 0 }),
    handle(),
    readBody,
    expect("ok"),
  ),
);

test(
  "HTTP/2 prefers the requestTimeout of the request",
  pipe(
    start(slow),
    withHandler({ requestTimeout: 50 }),
    handle({ options: { requestTimeout: 5000 } }),
    readBody,
    expect("ok"),
  ),
);

test(
  "HTTP/2 closes a session after sessionTimeout",
  pipe(
    start(silent),
    withHandler({ sessionTimeout: 50 }),
    tryCatch(handle(), get("name")),
    expect("TimeoutError"),
  ),
);

const ABORTS = [() => AbortSignal.abort(), () => AbortSignal.timeout(50)];

test(
  "HTTP/2 rejects with the AbortError of the AWS SDK",
  pipe(start(silent), (context) =>
    pipe(
      ABORTS,
      forEach((createSignal) =>
        pipe(
          HANDLERS,
          map((Handler) =>
            pipe(
              context,
              withHandler({ Handler }),
              assign({ abortSignal: () => createSignal() }),
              tryCatch(
                ({ abortSignal, ...rest }) =>
                  pipe(rest, handle({ options: { abortSignal } })),
                pick(["name", "message"]),
              ),
            ),
          ),
          forEach(expect({ name: "AbortError", message: "Request aborted" })),
        ),
      ),
    ),
  ),
);

test("HTTP/2 gives the error of the connection", (t) =>
  pipe(
    { t, url: "http://127.0.0.1:1" },
    (context) =>
      pipe(
        HANDLERS,
        map((Handler) =>
          pipe(
            context,
            withHandler({ Handler }),
            tryCatch(handle(), pick(["name", "code"])),
          ),
        ),
      ),
    forEach(expect({ name: "Error", code: "ERR_HTTP2_STREAM_CANCEL" })),
  ));

const boom = new Error("boom");

const upload = (body) => handle({ request: { method: "PUT", body } });

// The body only fails once it is read.
const failLater = async function* () {
  yield Buffer.from("a");
  yield Promise.reject(boom);
};

test(
  "HTTP/2 gives the error of a body which fails",
  pipe(
    start(silent),
    withHandler(),
    tryCatch(upload(Readable.from(failLater())), identity),
    expect(boom),
  ),
);

const halfAnswer = answerWith(({ response }) => {
  response.writeHead(200);
  response.write("half");
});

test(
  "HTTP/2 gives an error for an answer which does not end",
  pipe(
    start(halfAnswer),
    withHandler({ requestTimeout: 50 }),
    tryCatch(pipe(handle(), readBody), get("name")),
    expect("TimeoutError"),
  ),
);

test("HTTP/2 refuses a maxConcurrentStreams below 0, as the AWS SDK", (t) =>
  pipe(
    HANDLERS,
    map((Handler) =>
      pipe(
        { t, url: "http://127.0.0.1:1" },
        withHandler({ Handler, maxConcurrentStreams: -1 }),
        tryCatch(handle(), pick(["name", "message"])),
      ),
    ),
    forEach(
      expect({
        name: "RangeError",
        message: "maxConcurrentStreams must be greater than zero.",
      }),
    ),
  ));

const secureEcho = (certificate) => () =>
  http2.createSecureServer(certificate, (...[, response]) =>
    response.end("secure"),
  );

test("HTTP/2 connects with nodeHttp2ConnectOptions, for an https address", (t) =>
  pipe(t, createCertificate, (certificate) =>
    pipe(
      t,
      start(secureEcho(certificate), "https"),
      withHandler({ nodeHttp2ConnectOptions: { ca: certificate.cert } }),
      handle(),
      readBody,
      expect("secure"),
    ),
  ));

const putObject = new PutObjectCommand({
  Bucket: "b",
  Key: "k",
  Body: Readable.from([Buffer.from("abc")]),
  ContentLength: 3,
});

test(
  "HTTP/2 sends the streams of the AWS SDK, which its own handler refuses",
  pipe(
    start(echo),
    withHandler(),
    ({ url, handler }) =>
      new S3Client({
        ...config,
        endpoint: url,
        forcePathStyle: true,
        requestHandler: handler,
      }),
    callProp("send", putObject),
    get("$metadata.httpStatusCode"),
    expect(200),
  ),
);
