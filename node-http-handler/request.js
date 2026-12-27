import http from "node:http";
import https from "node:https";
import { once } from "node:events";
import {
  pipe,
  assign,
  callProp,
  first,
  get,
  noop,
  switchCase,
  tap,
  when,
} from "riocuru";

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

const waitForResponse = (request) => once(request, "response");

const createRequest = ({ protocol, options }) =>
  modules[protocol].request(options);

// Send with node:http or node:https, and return the response with its stream.
// write: sends the body and ends the request
export const sendRequest = pipe(
  assign({ request: createRequest }),
  tap(pipe(get("request"), callProp("on", "error", noop))),
  tap(limitConnection),
  tap(({ write, request }) => {
    write(request);
  }),
  get("request"),
  waitForResponse,
  first,
);
