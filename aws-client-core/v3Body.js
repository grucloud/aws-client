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
import { abortError } from "./signal.js";

// Reads the stream of a request before it is sent, when its length is not known:
// the caller may cancel it.

const createCancel = pipe(
  ({ signal }) => ({ signal, ...Promise.withResolvers() }),
  // The request may be cancelled between two chunks.
  tap(({ promise }) => {
    promise.catch(noop);
  }),
  ({ signal, promise, reject }) => ({
    promise,
    onAbort: () => pipe({ signal }, abortError, reject),
  }),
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
