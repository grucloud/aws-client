import http from "node:http";
import https from "node:https";
import { pipeline, Readable } from "node:stream";
import {
  pipe,
  all,
  assign,
  callProp,
  eq,
  flatMap,
  forEach,
  get,
  identity,
  isEmpty,
  isIn,
  map,
  noop,
  objOf,
  pick,
  prepend,
  reject,
  switchCase,
  tap,
  tryCatch,
  unless,
  when,
} from "riocuru";
import { agentOptions, CONNECTION_TIMEOUT, sendRequest } from "./request.js";

// As curl does, send the body when the server does not say to continue.
const CONTINUE_TIMEOUT = 1e3;

const ESCAPED = {
  "!": "%21",
  "'": "%27",
  "(": "%28",
  ")": "%29",
  "*": "%2A",
};

const escape = pipe(
  encodeURIComponent,
  callProp("replace", /[!'()*]/g, (character) =>
    pipe(ESCAPED, get([character])),
  ),
);

const toParameter = (key) => (value) => escape(key) + "=" + escape(value);

const toParameters = switchCase(
  pipe(get(1), isIn([null, undefined])),
  ([key]) => [escape(key)],
  ([key, value]) => pipe([value], callProp("flat"), map(toParameter(key))),
);

const queryString = pipe(
  get("query", {}),
  Object.entries,
  callProp("sort"),
  flatMap(toParameters),
  callProp("join", "&"),
  unless(isEmpty, prepend("?")),
);

const agentFor = ({ request, config }) =>
  pipe(
    request,
    switchCase(eq(get("protocol"), "https:"), "httpsAgent", "httpAgent"),
    (name) => pipe(config, get([name])),
  );

const toOptions = pipe(
  all({
    request: pipe(get("request"), pick(["method", "headers", "port"])),
    // An IPv6 address comes with its brackets
    host: pipe(
      get("request.hostname"),
      callProp("replace", /^\[(.*)\]$/, "$1"),
    ),
    path: ({ request }) => pipe(request, queryString, prepend(request.path)),
    signal: get("signal"),
    agent: agentFor,
  }),
  ({ request, ...options }) => ({ ...request, ...options }),
);

const end = (request) => (bytes) => request.end(bytes);

// The bytes of a view, which may be a part of its buffer
const toBuffer = switchCase(
  ArrayBuffer.isView,
  ({ buffer, byteOffset, byteLength }) =>
    Buffer.from(buffer, byteOffset, byteLength),
  (body) => Buffer.from(body),
);

const writeBody = (body) =>
  switchCase(
    () => body instanceof Readable,
    (request) => pipeline(body, request, noop),
    () => body,
    (request) => pipe(body, toBuffer, end(request)),
    callProp("end"),
  );

// The server may answer without reading the body, a redirection of S3 for
// example. The connection cannot be used again: the request is not finished.
const closeUnfinished = ({ request, response }) =>
  response.once("end", () =>
    pipe(request, unless(get("writableEnded"), callProp("destroy"))),
  );

const startContinueTimer = (request) =>
  setTimeout(() => request.emit("continue"), CONTINUE_TIMEOUT);

const writeOnContinue = (write) =>
  pipe(
    all({ request: identity, timer: startContinueTimer }),
    ({ request, timer }) =>
      pipe(
        ["continue", "response", "close"],
        forEach((event) => request.once(event, () => clearTimeout(timer))),
        () => request.once("continue", () => write(request)),
        () =>
          request.once("response", (response) =>
            closeUnfinished({ request, response }),
          ),
      ),
  );

const expectsContinue = pipe(
  get("headers", {}),
  ({ Expect, expect = Expect }) => expect,
  eq("100-continue"),
);

const toWrite = ({ request }) =>
  pipe(
    request,
    get("body"),
    writeBody,
    when(() => expectsContinue(request), writeOnContinue),
  );

const toResult = pipe(
  all({
    statusCode: get("statusCode"),
    reason: get("statusMessage"),
    headers: pipe(get("headers"), map(String)),
    body: identity,
  }),
  objOf("response"),
);

// The AWS SDK tries again after these errors
const CONNECTION_LOST = ["ECONNRESET", "EPIPE", "ETIMEDOUT"];

const nameLostConnection = when(
  pipe(get("code"), isIn(CONNECTION_LOST)),
  tap((error) => {
    error.name = "TimeoutError";
  }),
);

const send = tryCatch(
  pipe(
    assign({
      protocol: get("request.protocol"),
      connectionTimeout: get("config.connectionTimeout"),
      throwOnRequestTimeout: get("config.throwOnRequestTimeout"),
      logger: get("config.logger"),
      options: toOptions,
      body: get("request.body"),
      write: toWrite,
    }),
    sendRequest,
    toResult,
  ),
  pipe(nameLostConnection, reject),
);

const toConfig = ({
  connectionTimeout = CONNECTION_TIMEOUT,
  httpAgent = new http.Agent(agentOptions),
  httpsAgent = new https.Agent(agentOptions),
  requestTimeout,
  throwOnRequestTimeout = false,
  logger = console,
} = {}) => ({
  connectionTimeout,
  httpAgent,
  httpsAgent,
  requestTimeout,
  throwOnRequestTimeout,
  logger,
});

// The requestHandler of the AWS SDK clients
/* eslint-disable riocuru/no-class, riocuru/no-multiple-params -- The API of @smithy/node-http-handler. */
export class NodeHttpHandler {
  metadata = { handlerProtocol: "http/1.1" };

  constructor(options) {
    this.config = toConfig(options);
  }

  handle(
    request,
    { abortSignal, requestTimeout = this.config.requestTimeout } = {},
  ) {
    return send({
      request,
      config: this.config,
      signal: abortSignal,
      requestTimeout,
    });
  }

  destroy() {
    this.config.httpAgent.destroy();
    this.config.httpsAgent.destroy();
  }
}
