import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import net from "node:net";
import { Readable } from "node:stream";
import { setTimeout as delay } from "node:timers/promises";
import { text } from "node:stream/consumers";
import {
  pipe,
  all,
  applyTo,
  assign,
  callProp,
  flatMap,
  forEach,
  get,
  identity,
  map,
  noop,
  omit,
  pick,
  pluck,
  tap,
  tryCatch,
  slice,
} from "riocuru";
import { SNSClient, ListTopicsCommand } from "@aws-sdk/client-sns";
import { NodeHttpHandler as SmithyHandler } from "@smithy/node-http-handler";
import {
  NodeHttp2Handler,
  NodeHttpHandler,
  streamCollector,
} from "@grucloud/node-http-handler";
import { agentOptions } from "../request.js";
import { config, expect } from "../../test/mock.js";
import {
  answer,
  connectionCount,
  createCertificate,
  deadSocket,
  secure,
  serve,
  silent,
  start,
} from "./setup.js";

const createHandler = ({ Handler = NodeHttpHandler, ...options } = {}) =>
  pipe(
    () => new Handler(options),
    tap((handler) => test.after(() => handler.destroy())),
  );

const withHandler = (options) => assign({ handler: createHandler(options) });

const toRequest = pipe(
  ({ url }) => new URL(url),
  pick(["protocol", "hostname", "port"]),
  assign({ method: () => "GET", path: () => "/", headers: () => ({}) }),
);

const handle = ({ createOptions = noop, ...request } = {}) =>
  pipe(
    all({ handler: get("handler"), defaults: toRequest }),
    ({ handler, defaults }) =>
      handler.handle({ ...defaults, ...request }, createOptions()),
  );

const readBody = pipe(get("response.body"), text);

const handleEach = (names) => (context) =>
  pipe(
    names,
    map(() => pipe(context, handle(), readBody)),
  );

const rejects = (expected, createOptions) => (context) =>
  assert.rejects(pipe(context, handle({ createOptions })), expected);

const echo = serve((request, response) =>
  pipe(
    request,
    all({
      method: get("method"),
      url: get("url"),
      headers: pipe(get("headers"), omit(["host", "connection"])),
      body: text,
    }),
    JSON.stringify,
    (body) =>
      response
        .writeHead(200, "Fine", {
          "x-reply": "1",
          "set-cookie": ["a=1", "b=2"],
          date: "now",
        })
        .end(body),
  ),
);

const requests = {
  "a GET": {},
  // Sorting [key, value] pairs as strings puts "a!" before "a,".
  "a query with a key that prefixes another key": {
    query: { "a!": "two", a: "one" },
  },
  "a path with a query": {
    path: "/bucket/a%20b",
    query: {
      one: "1",
      list: ["x", "y z"],
      empty: "",
      none: [],
      missing: null,
      "k é*": "(!')*/é",
    },
  },
  "a text": { method: "POST", headers: { "x-test": "1" }, body: "é" },
  "an empty text": { method: "POST", body: "" },
  bytes: {
    method: "PUT",
    headers: { "content-length": "3" },
    body: new Uint8Array([97, 98, 99]),
  },
  // Both views select only the four ASCII bytes "abcd" from a larger buffer.
  "a DataView with a byte offset": {
    method: "PUT",
    body: new DataView(Uint8Array.of(0, 97, 98, 99, 100, 0).buffer, 1, 4),
  },
  "a multi-byte typed array with a byte offset": {
    method: "PUT",
    body: new Uint16Array(
      Uint8Array.of(0, 0, 97, 98, 99, 100, 0, 0).buffer,
      2,
      2,
    ),
  },
  "a body after 100-continue": {
    method: "PUT",
    headers: { Expect: "100-continue", "content-length": "3" },
    body: "abc",
  },
};

// The same request with both handlers: the server and the caller see no
// difference. Only the other handler closes the connection after 100-continue.
const outcome = ({ Handler, request }) =>
  pipe(
    withHandler({ Handler }),
    handle(request),
    all({
      status: get("response.statusCode"),
      reason: get("response.reason"),
      headers: pipe(
        get("response.headers"),
        omit(["connection", "keep-alive"]),
      ),
      request: pipe(readBody, JSON.parse),
    }),
  );

pipe(
  requests,
  Object.entries,
  forEach(([name, request]) =>
    test(
      `sends ${name} as the AWS SDK does`,
      pipe(
        start(echo),
        all({
          actual: outcome({ Handler: NodeHttpHandler, request }),
          expected: outcome({ Handler: SmithyHandler, request }),
        }),
        ({ actual, expected }) => assert.deepEqual(actual, expected),
      ),
    ),
  ),
);

const stream = () => Readable.from(["a", "b"]);

test(
  "sends a stream",
  pipe(
    start(echo),
    withHandler(),
    (context) => ({ context, send: handle({ method: "PUT", body: stream() }) }),
    ({ context, send }) => send(context),
    readBody,
    JSON.parse,
    get("body"),
    expect("ab"),
  ),
);

const listTopicsCommand = new ListTopicsCommand({});

const listTopics = pipe(
  ({ url, handler }) =>
    new SNSClient({ ...config, endpoint: url, requestHandler: handler }),
  callProp("send", listTopicsCommand),
);

const topics =
  "<ListTopicsResponse><ListTopicsResult><Topics><member><TopicArn>arn</TopicArn></member></Topics></ListTopicsResult></ListTopicsResponse>";

test(
  "is the requestHandler of an AWS SDK client",
  pipe(
    start(answer({ body: topics })),
    withHandler(),
    listTopics,
    get("Topics"),
    expect([{ TopicArn: "arn" }]),
  ),
);

const loseFirst = pipe(
  () => test.mock.fn((...[, response]) => response.end(topics)),
  tap((listener) =>
    listener.mock.mockImplementationOnce(({ socket }) => socket.destroy()),
  ),
  (listener) => serve(listener)(),
);

test(
  "lets the AWS SDK try again after a lost connection",
  pipe(
    start(loseFirst),
    withHandler(),
    tap(listTopics),
    connectionCount,
    expect(2),
  ),
);

test(
  "names a lost connection TimeoutError, not a refused one",
  pipe(
    start(() => net.createServer(callProp("destroy"))),
    withHandler(),
    tap(rejects({ name: "TimeoutError", code: "ECONNRESET" })),
    tap(pipe(get("server"), callProp("close"))),
    rejects({ name: "Error", code: "ECONNREFUSED" }),
  ),
);

test(
  "does not limit the time to wait for a free connection",
  pipe(
    start(answer({ wait: 200 })),
    withHandler({
      connectionTimeout: 50,
      httpAgent: new http.Agent({ keepAlive: true, maxSockets: 1 }),
    }),
    assign({ bodies: handleEach(["a", "b", "c"]) }),
    all({ bodies: get("bodies"), connections: connectionCount }),
    expect({ bodies: ["ok", "ok", "ok"], connections: 1 }),
  ),
);

// The first response holds the only socket. Check event order instead of
// measuring elapsed time: the queued request must reject before that body ends.
const holdSocket = serve((request, response) => {
  response.write("start");
  setTimeout(() => response.end("end"), 300);
});

const checkBoth = (check) => (context) =>
  pipe(
    [SmithyHandler, NodeHttpHandler],
    map.series((Handler) => pipe(context, check(Handler))),
  );

const queuedRejection = ({ error, createOptions }) =>
  pipe(
    start(holdSocket),
    checkBoth((Handler) =>
      pipe(
        withHandler({
          Handler,
          httpAgent: { maxSockets: 1 },
          throwOnRequestTimeout: true,
        }),
        assign({ active: handle() }),
        all({
          body: pipe(get("active"), readBody),
          released: pipe(
            tap(rejects(error, createOptions)),
            get("active.response.body.complete"),
          ),
        }),
        expect({ body: "startend", released: false }),
      ),
    ),
  );

test(
  "aborts a queued request before a socket is available",
  queuedRejection({
    error: { name: "AbortError" },
    createOptions: () => ({ abortSignal: AbortSignal.timeout(30) }),
  }),
);

test(
  "enforces requestTimeout while waiting for a socket",
  queuedRejection({
    error: { name: "TimeoutError", code: "ETIMEDOUT" },
    createOptions: () => ({ requestTimeout: 30 }),
  }),
);

test(
  "applies defaultSocketTimeout when socketTimeout is unset",
  pipe(
    start(answer({ wait: 300 })),
    checkBoth((Handler) =>
      pipe(
        withHandler({ Handler, defaultSocketTimeout: 30 }),
        rejects({ name: "TimeoutError" }),
      ),
    ),
  ),
);

const DEFAULT_TIMEOUT = Symbol.for("@smithy/defaultSocketTimeout");

const setServiceTimeout = callProp(
  "updateHttpClientConfig",
  DEFAULT_TIMEOUT,
  30,
);

test(
  "uses the service socket timeout from updateHttpClientConfig",
  pipe(
    start(answer({ wait: 200 })),
    checkBoth((Handler) =>
      pipe(
        withHandler({ Handler }),
        tap(pipe(get("handler"), setServiceTimeout)),
        rejects({ name: "TimeoutError" }),
      ),
    ),
  ),
);

test(
  "an explicit zero socketTimeout disables the default",
  pipe(
    start(answer({ wait: 150 })),
    checkBoth((Handler) =>
      pipe(
        withHandler({ Handler, socketTimeout: 0, defaultSocketTimeout: 30 }),
        handle(),
        readBody,
        expect("ok"),
      ),
    ),
  ),
);

test(
  "keeps a configured defaultSocketTimeout when the SDK supplies one",
  pipe(
    start(answer({ wait: 150 })),
    checkBoth((Handler) =>
      pipe(
        withHandler({ Handler, defaultSocketTimeout: 5000 }),
        tap(pipe(get("handler"), setServiceTimeout)),
        handle(),
        readBody,
        expect("ok"),
      ),
    ),
  ),
);

test(
  "rejects when the connection takes too long",
  pipe(
    tap((t) =>
      t.mock.method(http.Agent.prototype, "createConnection", deadSocket),
    ),
    (t) => ({ t, url: "http://127.0.0.1:1" }),
    withHandler({ connectionTimeout: 50 }),
    rejects({ name: "TimeoutError", message: "No connection after 50 ms" }),
  ),
);

test(
  "counts the TLS handshake in the connection timeout",
  pipe(
    start(silent, "https"),
    withHandler({ connectionTimeout: 50 }),
    rejects({ name: "TimeoutError" }),
  ),
);

test(
  "opens as many connections as allowed",
  pipe(
    start(answer({ wait: 50 })),
    withHandler({
      httpAgent: new http.Agent({ maxSockets: 2, keepAlive: true }),
    }),
    tap(handleEach(["a", "b", "c", "d"])),
    connectionCount,
    expect(2),
  ),
);

const createLogger = () => ({ warn: test.mock.fn() });

const warningsOf = pipe(
  get("handler.config.logger.warn.mock.calls"),
  pluck(["arguments", 0]),
);

const EXCEEDED = "a request has exceeded the configured 50 ms requestTimeout.";

test(
  "warns when the answer takes longer than requestTimeout, as the AWS SDK",
  pipe(
    start(answer({ wait: 150 })),
    withHandler({ requestTimeout: 50, logger: createLogger() }),
    assign({ body: pipe(handle(), readBody) }),
    all({ body: get("body"), warnings: warningsOf }),
    expect({
      body: "ok",
      warnings: [
        `@grucloud/node-http-handler - [WARN] ${EXCEEDED} Init client requestHandler with throwOnRequestTimeout=true to turn this into an error.`,
      ],
    }),
  ),
);

test(
  "rejects after requestTimeout with throwOnRequestTimeout",
  pipe(
    start(answer({ wait: 300 })),
    withHandler({ requestTimeout: 50, throwOnRequestTimeout: true }),
    rejects({
      name: "TimeoutError",
      code: "ETIMEDOUT",
      message: `@grucloud/node-http-handler - [ERROR] ${EXCEEDED}`,
    }),
  ),
);

test(
  "prefers the requestTimeout of the request",
  pipe(
    start(answer({ wait: 150 })),
    withHandler({ requestTimeout: 50, throwOnRequestTimeout: true }),
    handle({ createOptions: () => ({ requestTimeout: 5000 }) }),
    readBody,
    expect("ok"),
  ),
);

const pause = (time) => () => delay(time);

test(
  "closes the idle connections, not the slow ones",
  pipe(
    start(answer({ wait: 150 })),
    withHandler({
      httpAgent: new http.Agent({ ...agentOptions, timeout: 50 }),
    }),
    tap(handleEach(["a"])),
    tap(pause(200)),
    tap(handleEach(["a"])),
    connectionCount,
    expect(2),
  ),
);

test(
  "rejects with an AbortError when the signal is aborted",
  pipe(
    start(answer({ wait: 300 })),
    withHandler(),
    rejects({ name: "AbortError" }, () => ({
      abortSignal: AbortSignal.timeout(50),
    })),
  ),
);

const abortPlain = (signal) => (reason) => {
  signal.aborted = true;
  signal.reason = reason;
  signal.onabort?.();
};

const createPlain = pipe(
  () => ({ aborted: false, onabort: null }),
  all({ signal: identity, abort: abortPlain }),
);

const createNative = pipe(
  () => new AbortController(),
  all({
    signal: get("signal"),
    abort: (controller) => (reason) => controller.abort(reason),
  }),
);

const describeAbort = pick(["name", "message", "code", "cause"]);

const REASONS = [undefined, "stop", new RangeError("mine")];

const abortNow = ({ abort, reason }) => abort(reason);

const abortLater = (context) => {
  setTimeout(abortNow, 20, context);
};

const ABORTS = [createNative, createPlain].flatMap((create) =>
  REASONS.flatMap((reason) =>
    [abortNow, abortLater].map((when) => ({ create, reason, when })),
  ),
);

const abortWith =
  ({ url, create, reason, when }) =>
  (Handler) =>
    pipe(
      { url, reason, create },
      assign({ created: ({ create }) => create() }),
      ({ created, ...context }) => ({ ...context, ...created }),
      withHandler({ Handler }),
      tap(when),
      tryCatch(
        ({ signal, ...context }) =>
          handle({ createOptions: () => ({ abortSignal: signal }) })(context),
        describeAbort,
      ),
    );

// The reason that the platform creates is another one each time.
const withoutReason = assign({ cause: get("cause.message") });

test(
  "an aborted request has the error of @smithy/node-http-handler",
  pipe(
    start(answer({ wait: 300 })),
    ({ url }) => ABORTS.map((abort) => ({ url, ...abort })),
    forEach((context) =>
      pipe(
        [NodeHttpHandler, SmithyHandler],
        map(abortWith(context)),
        map(withoutReason),
        ([own, smithy]) => {
          assert.deepEqual(own, smithy);
          assert.equal(own.name, "AbortError");
        },
      ),
    ),
  ),
);

test(
  "accepts a signal { aborted, onabort } which is not aborted",
  pipe(
    start(answer()),
    withHandler(),
    handle({ createOptions: () => ({ abortSignal: createPlain().signal }) }),
    get("response.body"),
    text,
    expect("ok"),
  ),
);

// It receives the requests with Expect: 100-continue
const serveExpect = (listener) => () =>
  http.createServer().on("checkContinue", listener);

const refuse = serveExpect((...[, response]) =>
  response.writeHead(307).end("elsewhere"),
);

// Without 100-continue
const readSilently = serveExpect((request, response) =>
  pipe(request, text, (body) => {
    response.end(body);
  }),
);

const upload = {
  method: "PUT",
  headers: { expect: "100-continue", "content-length": "3" },
  body: "abc",
};

test(
  "does not send the body when the server refuses it, and frees the connection",
  pipe(
    start(refuse),
    withHandler({
      httpAgent: new http.Agent({ keepAlive: true, maxSockets: 1 }),
    }),
    assign({
      bodies: (context) =>
        pipe(
          ["a", "b"],
          map(() => pipe(context, handle(upload), readBody)),
        ),
    }),
    all({ bodies: get("bodies"), connections: connectionCount }),
    expect({ bodies: ["elsewhere", "elsewhere"], connections: 2 }),
  ),
);

test(
  "sends the body after a second without 100-continue",
  pipe(
    start(readSilently),
    withHandler(),
    handle(upload),
    readBody,
    expect("abc"),
  ),
);

const boom = new Error("boom");

const streamOf = (chunks) => Readable.from(chunks);

const failLater = pipe(
  () => [Buffer.from("a"), Promise.reject(boom)],
  streamOf,
);

// An error which was already given, when the request starts
const failBefore = pipe(
  () => new Readable({ read: noop }),
  tap(callProp("on", "error", noop)),
  tap(callProp("destroy", boom)),
);

const close = pipe(() => ["a"], streamOf, tap(callProp("destroy")));

const FAILURES = {
  "fails while it is sent": [failLater, boom],
  "has failed before": [failBefore, boom],
  "is closed": [close, { code: "ERR_STREAM_PREMATURE_CLOSE" }],
};

// The only connection is taken by a request without an answer.
const takeConnection = tap((context) => {
  pipe(context, tryCatch(handle(), noop));
});

const PREPARATIONS = {
  "": identity,
  ", without a free connection": takeConnection,
};

pipe(
  FAILURES,
  Object.entries,
  flatMap(([name, [createBody, expected]]) =>
    pipe(
      PREPARATIONS,
      Object.entries,
      map(([detail, prepare]) => ({
        name: `gives the error of a body which ${name}${detail}`,
        createBody,
        expected,
        prepare,
      })),
    ),
  ),
  forEach(({ name, createBody, expected, prepare }) =>
    test(
      name,
      { timeout: 5e3 },
      pipe(
        start(silent),
        withHandler({
          httpAgent: new http.Agent({ keepAlive: true, maxSockets: 1 }),
        }),
        prepare,
        (context) =>
          assert.rejects(
            () => handle({ method: "PUT", body: createBody() })(context),
            expected,
          ),
      ),
    ),
  ),
);

const agentsOf = pipe(
  get("handler.config"),
  pick(["httpAgent", "httpsAgent"]),
  map(pick(["options", "maxSockets"])),
);

const ping = pipe(handle(), readBody, expect("ok"));

test(
  "creates the agents with their options",
  pipe(
    start(answer()),
    withHandler({ httpAgent: { maxSockets: 7 }, httpsAgent: { ca: "ca" } }),
    tap(ping),
    agentsOf,
    all({
      http: get("httpAgent.maxSockets"),
      https: get("httpsAgent.maxSockets"),
      ca: get("httpsAgent.options.ca"),
      keepAlive: get("httpAgent.options.keepAlive"),
    }),
    expect({ http: 7, https: 50, ca: "ca", keepAlive: true }),
  ),
);

const AGENTS = {
  httpAgent: new http.Agent(),
  httpsAgent: { addRequest: noop, destroy: noop },
};

test("keeps an agent, also the one of another package", () =>
  pipe(
    AGENTS,
    (options) => new NodeHttpHandler(options),
    get("config"),
    tap(({ httpAgent }) => assert.equal(httpAgent, AGENTS.httpAgent)),
    ({ httpsAgent }) => assert.equal(httpsAgent, AGENTS.httpsAgent),
  ));

// Not in a pipeline, which would wait for the answer
const orWaiting = (context) =>
  Promise.race([handle()(context), delay(100, "waiting")]);

test(
  "has no connection timeout with 0",
  pipe(
    tap((t) =>
      t.mock.method(http.Agent.prototype, "createConnection", deadSocket),
    ),
    (t) => ({ t, url: "http://127.0.0.1:1" }),
    withHandler({ connectionTimeout: 0 }),
    orWaiting,
    expect("waiting"),
  ),
);

const withOptions = (getOptions) =>
  assign({ handler: () => new NodeHttpHandler(getOptions) });

const AGENT = { httpAgent: { maxSockets: 7 } };

const GETTERS = {
  "a promise": () => Promise.resolve(AGENT),
  "an object": () => AGENT,
};

pipe(
  GETTERS,
  Object.entries,
  forEach(([name, getOptions]) =>
    test(
      `takes a function which gives ${name}`,
      pipe(
        start(answer()),
        withOptions(getOptions),
        tap(ping),
        tap(({ handler }) => handler.destroy()),
        get("handler.config.httpAgent.maxSockets"),
        expect(7),
      ),
    ),
  ),
);

const waitABit = () => delay(10);

test("rejects with the error of the function of its options", () =>
  pipe(
    { url: "http://127.0.0.1:1" },
    withOptions(() => Promise.reject(boom)),
    tap(({ handler }) => handler.destroy()),
    // The error is not unhandled before the first request.
    tap(waitABit),
    rejects(boom),
  ));

test("accepts null as its options", () =>
  assert.equal(new NodeHttpHandler(null).config.connectionTimeout, 30e3));

test("checks the certificate of the server", (t) =>
  pipe(t, createCertificate, (certificate) =>
    pipe(
      t,
      start(secure(certificate), "https"),
      withHandler(),
      rejects({ code: "DEPTH_ZERO_SELF_SIGNED_CERT" }),
    ),
  ));

const partial = serve((...[, response]) => {
  response.writeHead(200, { "content-length": "10" });
  response.write("a");
});

const INACTIVITY = {
  "the answer": silent,
  "the end of the answer": partial,
};

pipe(
  INACTIVITY,
  Object.entries,
  forEach(([name, createServer]) =>
    test(
      `rejects without any byte during socketTimeout, before ${name}, as the AWS SDK`,
      pipe(start(createServer), (context) =>
        pipe(
          [NodeHttpHandler, SmithyHandler],
          map((Handler) =>
            pipe(
              context,
              withHandler({ Handler, socketTimeout: 50 }),
              tryCatch(
                pipe(handle(), readBody),
                pipe(
                  pick(["name", "message"]),
                  assign({
                    message: pipe(get("message"), slice(0, 90)),
                  }),
                ),
              ),
            ),
          ),
          pluck("name"),
          expect(["TimeoutError", "TimeoutError"]),
        ),
      ),
    ),
  ),
);

test(
  "waits for a slow answer without socketTimeout, also after a request which had one",
  pipe(
    start(answer({ wait: 150 })),
    withHandler({ socketTimeout: 5000, httpAgent: { maxSockets: 1 } }),
    tap(ping),
    tap(({ handler }) =>
      handler.updateHttpClientConfig("socketTimeout", undefined),
    ),
    tap(ping),
    connectionCount,
    expect(1),
  ),
);

const OWN = { handle: noop };

const TIMEOUT = { requestTimeout: 5 };

test("create keeps a handler, and makes one from options", () =>
  pipe(
    [NodeHttpHandler, NodeHttp2Handler],
    tap(forEach((Handler) => assert.equal(Handler.create(OWN), OWN))),
    tap(forEach((Handler) => assert.ok(Handler.create() instanceof Handler))),
    map(callProp("create", TIMEOUT)),
    map(callProp("httpHandlerConfigs")),
    pluck("requestTimeout"),
    expect([5, 5]),
  ));

const LOGGER = { warn: noop };

const CHANGES = [
  ["requestTimeout", 7],
  [Symbol.for("logger"), LOGGER],
  [DEFAULT_TIMEOUT, undefined],
];

const change = tap(({ handler }) =>
  CHANGES.forEach(([key, value]) => handler.updateHttpClientConfig(key, value)),
);

const configOf = pipe(
  tap(handle()),
  ({ handler }) => handler.httpHandlerConfigs(),
  pick(["requestTimeout", "socketTimeout", "logger"]),
);

const SOCKET = { socketTimeout: 9 };

const CHANGED = { requestTimeout: 7, socketTimeout: 9, logger: LOGGER };

pipe(
  {
    "an object": SOCKET,
    "a function": () => Promise.resolve(SOCKET),
  },
  Object.entries,
  forEach(([name, options]) =>
    test(
      `updateHttpClientConfig changes the options of ${name}, as the AWS SDK`,
      pipe(start(answer()), (context) =>
        pipe(
          [NodeHttpHandler, SmithyHandler],
          map((Handler) =>
            pipe(
              context,
              assign({ handler: () => new Handler(options) }),
              change,
              configOf,
            ),
          ),
          forEach(expect(CHANGED)),
        ),
      ),
    ),
  ),
);

test("updateHttpClientConfig keeps the agent and the logger of the handler", () =>
  pipe(
    LOGGER,
    (logger) => ({ httpAgent: new http.Agent(), logger }),
    (options) => ({ options, handler: new NodeHttpHandler(options) }),
    tap(({ handler }) => {
      handler.updateHttpClientConfig(Symbol.for("logger"), console);
      handler.updateHttpClientConfig("httpsAgent", { maxSockets: 3 });
    }),
    tap(({ options, handler: { config } }) => {
      assert.equal(config.httpAgent, options.httpAgent);
      assert.equal(config.logger, LOGGER);
    }),
    get("handler.config.httpsAgent.maxSockets"),
    expect(3),
  ));

test("httpHandlerConfigs is empty before the options of a function", () =>
  pipe(
    { getOptions: () => Promise.reject(boom) },
    ({ getOptions }) => new NodeHttpHandler(getOptions),
    tap(callProp("updateHttpClientConfig", "requestTimeout", 1)),
    callProp("httpHandlerConfigs"),
    expect({}),
  ));

test("streamCollector gives the bytes of a stream", () =>
  pipe(
    [
      () => streamOf([Buffer.from("a"), Buffer.from("b")]),
      () => new Blob(["ab"]).stream(),
    ],
    map(applyTo()),
    map(streamCollector),
    forEach(expect(Uint8Array.of(97, 98))),
  ));
