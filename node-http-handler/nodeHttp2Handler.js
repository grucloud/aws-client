import http2 from "node:http2";
import {
  all,
  and,
  assign,
  eq,
  find,
  get,
  gt,
  identity,
  lt,
  map,
  noop,
  not,
  objOf,
  omit,
  or,
  pipe,
  reject,
  switchCase,
  tap,
  when,
} from "riocuru";
import { refuseAborted, watchSignal } from "./abort.js";
import { toWrite } from "./body.js";
import { Configurable } from "./configurable.js";
import { pathOf } from "./query.js";
import { watchBody } from "./request.js";

// The requests to an address share a session: { session, authority, isIsolated, count }

const isMissing = (name) => eq(get(name, null), null);

const credentialsOf = switchCase(
  and(isMissing("username"), isMissing("password")),
  "",
  ({ username, password }) => `${username ?? ""}:${password ?? ""}@`,
);

const portOf = switchCase(get("port"), ({ port }) => `:${port}`, "");

const authorityOf = pipe(
  assign({ credentials: credentialsOf, suffix: portOf }),
  ({ protocol, credentials, hostname, suffix }) =>
    `${protocol}//${credentials}${hostname}${suffix}`,
);

const connect = ({ authority, config }) =>
  http2.connect(authority, config.nodeHttp2ConnectOptions);

const limitSession = ({ session, config }) =>
  session.setTimeout(config.sessionTimeout, () => session.destroy());

// The error of a session is also the one of its requests.
const watchSession = tap(({ session }) => {
  session.on("error", noop);
  session.once("goaway", () => session.close());
  // It does not keep the process alive without a request.
  session.unref();
});

const keepEntry = ({ entries, entry }) => {
  entries.add(entry);
  entry.session.once("close", () => entries.delete(entry));
};

const createEntry = pipe(
  assign({ session: connect }),
  watchSession,
  tap(when(get("config.sessionTimeout"), limitSession)),
  assign({
    entry: all({
      session: get("session"),
      authority: get("authority"),
      isIsolated: get("isIsolated"),
      count: 0,
    }),
  }),
  tap(keepEntry),
  get("entry"),
);

// 0 is without a limit.
const maximumOf = pipe(
  get("config.maxConcurrentStreams"),
  switchCase(Boolean, identity, Infinity),
);

const isAvailable = ({ authority, maximum }) =>
  and(
    not(get("isIsolated")),
    eq(get("authority"), authority),
    not(get("session.closed")),
    not(get("session.destroyed")),
    lt(get("count"), maximum),
  );

const findEntry = switchCase(get("isIsolated"), undefined, (context) =>
  pipe([...context.entries], find(isAvailable(context))),
);

const checkMaximum = when(
  gt(0, get("config.maxConcurrentStreams", 0)),
  pipe(
    () => new RangeError("maxConcurrentStreams must be greater than zero."),
    reject,
  ),
);

const takeEntry = pipe(
  assign({ maximum: maximumOf }),
  assign({ entry: findEntry }),
  switchCase(get("entry"), get("entry"), createEntry),
);

// The frames of HTTP/2 replace this header, which Node.js refuses.
const headersOf = pipe(get("headers", {}), omit(["transfer-encoding"]));

const openStream = ({ entry, request }) =>
  pipe(
    request,
    all({ headers: headersOf, path: pathOf, method: get("method") }),
    ({ headers, path, method }) =>
      entry.session.request({ ...headers, ":path": path, ":method": method }),
  );

const releaseEntry = pipe(
  tap((entry) => {
    entry.count -= 1;
  }),
  when(eq(get("count"), 0), ({ session, isIsolated }) =>
    pipe(
      { session, isIsolated },
      switchCase(
        get("isIsolated"),
        () => session.close(),
        () => session.unref(),
      ),
    ),
  ),
);

const countStream = ({ entry, request }) => {
  entry.count += 1;
  entry.session.ref();
  request.once("close", () => releaseEntry(entry));
};

const timeoutError = (time) =>
  Object.assign(
    new Error(`Stream timed out because of no activity for ${time} ms`),
    { name: "TimeoutError" },
  );

const destroy = (request) => (error) => request.destroy(error);

const limitStream = ({ request, requestTimeout }) =>
  request.setTimeout(requestTimeout, () =>
    pipe(requestTimeout, timeoutError, destroy(request)),
  );

const nameLostSession = when(
  get("entry.session.destroyed"),
  tap(({ error }) => {
    error.name = "TimeoutError";
  }),
);

const noAnswer = pipe(
  assign({
    error: () =>
      new Error("Unexpected error: http2 request did not get a response"),
  }),
  nameLostSession,
  get("error"),
);

// In an array: a pipeline would wait for the promise.
const headersOfAnswer = pipe(
  assign({ answer: () => [Promise.withResolvers()] }),
  tap(({ request, entry, answer: [{ resolve, reject: fail }] }) => {
    request.once("response", resolve);
    request.on("error", fail);
    request.once("close", () => pipe({ entry }, noAnswer, fail));
  }),
  ({ answer: [{ promise }] }) => [promise],
);

// The status is a number, as in the AWS SDK.
const toResult = ({ headers, request }) => ({
  response: {
    statusCode: headers[":status"],
    headers: {
      ...pipe({ ...headers }, map(String)),
      ":status": headers[":status"],
    },
    body: request,
  },
});

const race = (promises) => Promise.race(promises);

const waitForAnswer = pipe(
  assign({
    headers: pipe(({ answers, failures }) => [...answers, ...failures], race),
  }),
  toResult,
);

const send = pipe(
  refuseAborted,
  checkMaximum,
  assign({
    authority: pipe(get("request"), authorityOf),
    body: get("request.body"),
    write: toWrite,
  }),
  assign({ entry: takeEntry }),
  // From here, request is the stream.
  assign({ request: openStream }),
  tap(countStream),
  tap(when(get("requestTimeout"), limitStream)),
  assign({ answers: headersOfAnswer }),
  watchSignal,
  assign({ failures: watchBody }),
  tap(({ write, request }) => {
    write(request);
  }),
  waitForAnswer,
);

/* eslint-disable riocuru/no-class, riocuru/no-multiple-params -- The API of @smithy/node-http-handler. */
export class NodeHttp2Handler extends Configurable {
  metadata = { handlerProtocol: "h2" };
  entries = new Set();

  constructor(options) {
    super({ options, toConfig: identity });
  }

  handle(request, { abortSignal, requestTimeout, isEventStream } = {}) {
    return pipe(
      () => this.getConfig(),
      all({
        entries: () => this.entries,
        request: () => request,
        config: identity,
        signal: () => abortSignal,
        requestTimeout: (config) => requestTimeout ?? config.requestTimeout,
        isIsolated: or(() => isEventStream, get("disableConcurrentStreams")),
      }),
      send,
    )();
  }

  destroy() {
    this.entries.forEach(({ session }) => session.destroy());
  }
}
