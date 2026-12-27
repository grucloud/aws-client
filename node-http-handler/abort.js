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

const destroy = (request) => (error) => request.destroy(error);

const listen = ({ request, signal, onAbort }) => {
  signal.addEventListener("abort", onAbort, { once: true });
  request.once("close", () => signal.removeEventListener("abort", onAbort));
};

// { request, signal }: destroys the request once the signal is aborted
export const watchSignal = tap(
  when(
    get("signal"),
    pipe(
      ({ request, signal }) => ({
        request,
        signal,
        onAbort: () => pipe(signal, toError, destroy(request)),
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
