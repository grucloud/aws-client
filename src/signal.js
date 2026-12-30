import { once } from "node:events";
import { setTimeout as wait } from "node:timers/promises";
import {
  all,
  assign,
  get,
  gt,
  identity,
  isFunction,
  not,
  or,
  pipe,
  reject,
  switchCase,
  tap,
  tryCatch,
  when,
} from "riocuru";

// The signals that the AWS SDK accepts: the one of the platform, the one of a package such as
// abort-controller, or { aborted, onabort }.

const isNative = (signal) => signal instanceof AbortSignal;

const listen = switchCase(
  pipe(get("signal.addEventListener"), isFunction),
  ({ signal, onAbort }) => signal.addEventListener("abort", onAbort),
  ({ signal, onAbort }) => {
    signal.onabort = onAbort;
  },
);

const abort = ({ signal, controller }) => controller.abort(signal.reason);

// One controller for all the requests of a signal, which gets a single listener.
const controllers = new WeakMap();

const toContext = (signal) => ({ signal, controller: new AbortController() });

const listenOnce = pipe(
  assign({ onAbort: (context) => () => abort(context) }),
  listen,
);

const createController = pipe(
  toContext,
  tap(listenOnce),
  tap(({ signal, controller }) => {
    controllers.set(signal, controller);
  }),
  get("controller"),
);

const controllerOf = (signal) =>
  controllers.get(signal) ?? createController(signal);

const adapt = pipe(
  all({ signal: identity, controller: controllerOf }),
  // It may be aborted without a call of its listener.
  tap.if(get("signal.aborted"), abort),
  get("controller.signal"),
);

// A signal of the platform, which fetch and AbortSignal.any need
export const toSignal = switchCase(or(not(Boolean), isNative), identity, adapt);

const isError = (value) => value instanceof Error;

// The error of the AWS SDK for all the ways to cancel a request: the reason is its cause
// when it is an error, or its message.
export const abortError = pipe(
  get("signal.reason"),
  switchCase(
    isError,
    (cause) => new Error("Request aborted", { cause }),
    (reason) => new Error(String(reason)),
  ),
  tap((error) => {
    error.name = "AbortError";
  }),
);

export const sleep = when(gt(get("delay"), 0), ({ delay, signal }) =>
  wait(delay, undefined, { signal }),
);

// The event is not sent again when the signal is already aborted, by the call for example.
const waitForAbort = tap.if(not(get("signal.aborted")), ({ signal, done }) =>
  once(signal, "abort", { signal: done.signal }),
);

const start = ({ call }) => Promise.try(call);

const rejectOnAbort = pipe(waitForAbort, abortError, reject);

const race = (context) =>
  Promise.race([start(context), rejectOnAbort(context)]);

// { signal, call } => what call gives, or the error of the signal
export const raceAbort = switchCase(
  get("signal"),
  pipe(
    assign({ done: () => new AbortController() }),
    // The listener does not stay on the signal.
    tryCatch(race, undefined, ({ done }) => done.abort()),
  ),
  start,
);
