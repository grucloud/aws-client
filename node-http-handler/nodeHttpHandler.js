import http from "node:http";
import https from "node:https";
import {
  all,
  assign,
  eq,
  filterOut,
  get,
  identity,
  isFunction,
  isIn,
  map,
  objOf,
  pick,
  pipe,
  reject,
  switchCase,
  tap,
  tryCatch,
  unless,
  when,
  replace,
} from "riocuru";
import { toWrite } from "./body.js";
import { Configurable, defaultSocketTimeout } from "./configurable.js";
import { pathOf } from "./query.js";
import { agentOptions, CONNECTION_TIMEOUT, sendRequest } from "./request.js";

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
    host: pipe(get("request.hostname"), replace(/^\[(.*)\]$/, "$1")),
    path: pipe(get("request"), pathOf),
    agent: agentFor,
  }),
  ({ request, ...options }) => ({ ...request, ...options }),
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
      socketTimeout: ({ config }) =>
        config.socketTimeout ?? defaultSocketTimeout(config),
      throwOnRequestTimeout: get("config.throwOnRequestTimeout"),
      logger: get("config.logger", console),
      options: toOptions,
      body: get("request.body"),
      write: toWrite,
    }),
    sendRequest,
    toResult,
  ),
  pipe(nameLostConnection, reject),
);

// The options of an agent => an agent. The one of another package, such as a proxy, is kept.
const toAgent = ({ Agent }) =>
  unless(
    pipe(get("destroy"), isFunction),
    (options) => new Agent({ ...agentOptions, ...options }),
  );

const setAgents = assign({
  httpAgent: pipe(get("httpAgent"), toAgent(http)),
  httpsAgent: pipe(get("httpsAgent"), toAgent(https)),
});

const DEFAULTS = {
  connectionTimeout: CONNECTION_TIMEOUT,
  throwOnRequestTimeout: false,
};

const toConfig = pipe(
  Object.entries,
  filterOut(eq(get(1), undefined)),
  Object.fromEntries,
  (options) => ({ ...DEFAULTS, ...options }),
  setAgents,
);

// The requestHandler of the AWS SDK clients
/* eslint-disable riocuru/no-class, riocuru/no-multiple-params -- The API of @smithy/node-http-handler. */
export class NodeHttpHandler extends Configurable {
  metadata = { handlerProtocol: "http/1.1" };

  constructor(options) {
    super({ options, toConfig });
  }

  handle(request, { abortSignal, requestTimeout } = {}) {
    return pipe(
      () => this.getConfig(),
      all({
        request: () => request,
        config: identity,
        signal: () => abortSignal,
        requestTimeout: (config) => requestTimeout ?? config.requestTimeout,
      }),
      send,
    )();
  }

  destroy() {
    this.config?.httpAgent.destroy();
    this.config?.httpsAgent.destroy();
  }
}
/* eslint-enable riocuru/no-class, riocuru/no-multiple-params */

export { NodeHttp2Handler } from "./nodeHttp2Handler.js";

export { streamCollector } from "./streamCollector.js";

// In milliseconds: none
export const DEFAULT_REQUEST_TIMEOUT = 0;
