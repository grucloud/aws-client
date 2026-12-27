import {
  assign,
  callProp,
  eq,
  get,
  noop,
  pipe,
  reject,
  switchCase,
  tap,
  tryCatch,
} from "riocuru";

// The stream of a request is read before it is sent: the caller may cancel it.

const abortError = () =>
  Object.assign(new Error("Request aborted"), { name: "AbortError" });

const createCancel = pipe(
  () => Promise.withResolvers(),
  // The request may be cancelled between two chunks.
  tap(({ promise }) => {
    promise.catch(noop);
  }),
  ({ promise, reject }) => ({ promise, onAbort: pipe(abortError, reject) }),
);

const withSignal =
  (method) =>
  ({ signal, cancel }) =>
    signal[method]("abort", cancel.onAbort);

// The next chunk, unless the request is cancelled before. As with the AWS SDK, the
// stream is not destroyed: it belongs to the caller.
const nextChunk = ({ iterator, cancel }) =>
  Promise.race([iterator.next(), cancel.promise]);

const cancellable = (context) => ({
  [Symbol.asyncIterator]: () => ({ next: () => nextChunk(context) }),
});

const readUntilAborted = pipe(
  assign({
    iterator: pipe(get("body"), callProp(Symbol.asyncIterator)),
    cancel: createCancel,
  }),
  tryCatch(
    pipe(tap(withSignal("addEventListener")), ({ read, ...context }) =>
      pipe(context, cancellable, read),
    ),
    undefined,
    withSignal("removeEventListener"),
  ),
);

// { body, signal, read } => read(body), which stops when the signal is aborted
export const readBody = switchCase(
  get("signal.aborted"),
  pipe(abortError, reject),
  eq(get("signal"), undefined),
  ({ body, read }) => read(body),
  readUntilAborted,
);
