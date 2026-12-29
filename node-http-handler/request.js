import http from "node:http";
import https from "node:https";
import { finished, Readable } from "node:stream";
import { pipe, assign, get, tryCatch, switchCase, tap, when } from "riocuru";
import { failRequest, refuseAborted, watchSignal } from "./abort.js";

export const CONNECTION_TIMEOUT = 30e3;

const modules = { "http:": http, "https:": https };

// An idle connection is closed after the same time as with the native fetch,
// before AWS closes it: a request on a closed connection fails.
export const agentOptions = { keepAlive: true, maxSockets: 50, timeout: 4e3 };

const timeoutError = (connectionTimeout) =>
  Object.assign(new Error("No connection after " + connectionTimeout + " ms"), {
    name: "TimeoutError",
  });

const connectedEvent = switchCase(get("encrypted"), "secureConnect", "connect");

const startTimer = ({ request, connectionTimeout }) =>
  setTimeout(
    () => request.destroy(timeoutError(connectionTimeout)),
    connectionTimeout,
  );

const clearOn = ({ socket, event, timer }) =>
  socket.once(event, () => clearTimeout(timer));

const limitSocket = pipe(
  assign({ timer: startTimer, event: pipe(get("socket"), connectedEvent) }),
  tap(clearOn),
  assign({ event: "close" }),
  clearOn,
);

const onSocket = ({ request, connectionTimeout }) =>
  when(
    get("connecting"),
    pipe((socket) => ({ request, socket, connectionTimeout }), limitSocket),
  );

// The "socket" event comes once the request has its connection: the time to
// wait for a free one does not count.
const limitConnection = pipe(
  assign({ listener: onSocket }),
  ({ request, listener }) => request.once("socket", listener),
);

const requestTimeoutMessage =
  (level) =>
  ({ requestTimeout }) =>
    `@grucloud/node-http-handler - [${level}] a request has exceeded the configured ${requestTimeout} ms requestTimeout.`;

const requestTimeoutError = (options) =>
  Object.assign(new Error(requestTimeoutMessage("ERROR")(options)), {
    name: "TimeoutError",
    code: "ETIMEDOUT",
  });

// As in the AWS SDK, a warning unless throwOnRequestTimeout is true
const onRequestTimeout = switchCase(
  get("throwOnRequestTimeout"),
  (options) => pipe(options, requestTimeoutError, failRequest(options)),
  (options) =>
    options.logger.warn?.(
      `${requestTimeoutMessage("WARN")(options)} Init client requestHandler with throwOnRequestTimeout=true to turn this into an error.`,
    ),
);

const startRequestTimer = (options) =>
  setTimeout(() => onRequestTimeout(options), options.requestTimeout);

// The time until the answer, without its body. The time to wait for a free connection counts.
const requestTimer = switchCase(
  get("requestTimeout"),
  startRequestTimer,
  undefined,
);

const socketTimeoutError = ({ socketTimeout }) =>
  Object.assign(
    new Error(
      `@grucloud/node-http-handler - the request socket timed out after ${socketTimeout} ms of inactivity.`,
    ),
    { name: "TimeoutError" },
  );

// The error is for the reader of the body once there is an answer.
const onSocketTimeout = (options) =>
  pipe(
    options,
    socketTimeoutError,
    tap((error) => options.received.response?.destroy(error)),
    (error) => options.request.destroy(error),
  );

// The time without any byte, of the request and of the answer. The agent sets its own one
// again for the next request.
const limitInactivity = pipe(
  assign({ received: () => ({}) }),
  tap(({ request, received }) =>
    request.once("response", (response) => {
      received.response = response;
    }),
  ),
  (options) =>
    options.request.setTimeout(options.socketTimeout, () =>
      onSocketTimeout(options),
    ),
);

// Resolve on headers. Abort, deadline and upload errors reject the same
// promise immediately, even before the agent assigns a socket.
export const listenForResponse = pipe(
  assign({ answer: () => Promise.withResolvers() }),
  tap(({ request, answer }) => {
    request.once("response", answer.resolve);
    request.on("error", answer.reject);
  }),
  watchSignal,
  tap(
    when(
      ({ body }) => body instanceof Readable,
      (context) => {
        finished(
          context.body,
          { writable: false },
          when(Boolean, failRequest(context)),
        );
      },
    ),
  ),
);

export const writeAndWait = pipe(
  tap(({ request, write }) => {
    write(request);
  }),
  get("answer.promise"),
);

const waitForResponse = tryCatch(
  writeAndWait,
  undefined,
  pipe(get("timer"), clearTimeout),
);

const createRequest = ({ protocol, options }) =>
  modules[protocol].request(options);

// Send with node:http or node:https, and return the response with its stream.
// body: the stream which write sends, if there is one
// write: sends the body and ends the request
export const sendRequest = pipe(
  refuseAborted,
  assign({ request: createRequest }),
  listenForResponse,
  // 0 is without a limit, as in the AWS SDK.
  tap(when(get("connectionTimeout"), limitConnection)),
  tap(when(get("socketTimeout"), limitInactivity)),
  assign({ timer: requestTimer }),
  waitForResponse,
);
