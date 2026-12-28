import { pipeline, Readable } from "node:stream";
import {
  all,
  callProp,
  eq,
  forEach,
  get,
  identity,
  isFunction,
  noop,
  pipe,
  switchCase,
  unless,
  when,
} from "riocuru";

// As curl does, send the body when the server does not say to continue.
const CONTINUE_TIMEOUT = 1e3;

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

// With HTTP/2, the event has the headers: the request is a stream which is also the response.
const responseOf = switchCase(
  pipe(get("response.once"), isFunction),
  get("response"),
  get("request"),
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
            closeUnfinished({
              request,
              response: responseOf({ request, response }),
            }),
          ),
      ),
  );

const expectsContinue = pipe(
  get("headers", {}),
  ({ Expect, expect = Expect }) => expect,
  eq("100-continue"),
);

// { request }: the request of a client => a function which sends its body
export const toWrite = ({ request }) =>
  pipe(
    request,
    get("body"),
    writeBody,
    when(() => expectsContinue(request), writeOnContinue),
  );
