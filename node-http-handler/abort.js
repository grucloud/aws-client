import { get, isFunction, pipe, reject, switchCase, tap, when } from "riocuru";

// The signal of a request: the one of the platform, the one of a package, or
// { aborted, onabort }, which the AWS SDK accepts too.

const isError = (value) => value instanceof Error;

const nameAbort = tap((error) => {
  error.name = "AbortError";
});

// As @smithy/node-http-handler: the reason is the cause when it is an error, or the message.
const toError = pipe(
  get("reason"),
  switchCase(
    isError,
    (cause) => new Error("Request aborted", { cause }),
    Boolean,
    (reason) => new Error(String(reason)),
    () => new Error("Request aborted"),
  ),
  nameAbort,
);

export const refuseAborted = when(
  get("signal.aborted"),
  pipe(get("signal"), toError, reject),
);

// Node delays the error event of a queued HTTP/1 request until a socket is free.
export const failRequest =
  ({ request, answer }) =>
  (error) => {
    answer.reject(error);
    request.destroy(error);
  };

const listen = ({ request, signal, onAbort }) => {
  signal.addEventListener("abort", onAbort, { once: true });
  request.once("close", () => signal.removeEventListener("abort", onAbort));
};

// { request, signal }: destroys the request once the signal is aborted
export const watchSignal = tap(
  when(
    get("signal"),
    pipe(
      ({ request, signal, answer }) => ({
        request,
        signal,
        onAbort: () => pipe(signal, toError, failRequest({ request, answer })),
      }),
      switchCase(
        pipe(get("signal.addEventListener"), isFunction),
        listen,
        ({ signal, onAbort }) => {
          signal.onabort = onAbort;
        },
      ),
    ),
  ),
);
