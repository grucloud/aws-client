import { Readable } from "node:stream";
import {
  all,
  and,
  assign,
  callProp,
  eq,
  filterOut,
  first,
  groupBy,
  get,
  identity,
  includes,
  isEmpty,
  isIn,
  map,
  not,
  omit,
  pipe,
  pluck,
  reject,
  set,
  size,
  some,
  switchCase,
  tap,
  tryCatch,
  unless,
  values,
  when,
  startsWith,
} from "riocuru";

// The names and the codes that Node.js gives to the errors of undici
const NETWORK_ERRORS = {
  UND_ERR_CONNECT_TIMEOUT: { name: "TimeoutError", code: "ETIMEDOUT" },
  UND_ERR_HEADERS_TIMEOUT: { name: "TimeoutError", code: "ETIMEDOUT" },
  UND_ERR_BODY_TIMEOUT: { name: "TimeoutError", code: "ETIMEDOUT" },
  UND_ERR_SOCKET: { name: "TimeoutError", code: "ECONNRESET" },
};

// fetch hides the reason of a network error in its cause.
const toNetworkError = ({ message, cause }) =>
  Object.assign(new Error(`${message}: ${cause.message}`, { cause }), {
    code: cause.code,
    ...NETWORK_ERRORS[cause.code],
  });

const isNetworkError = and(
  (error) => error instanceof TypeError,
  get("cause.code"),
);

export const explainNetworkErrors = (send) =>
  tryCatch(send, pipe(when(isNetworkError, toNetworkError), reject));

export const isIterable = (value) => Symbol.asyncIterator in Object(value);

// A request with a stream
export const hasStream = pipe(get("input"), values, some(isIterable));

const toIterator = ({ body, iterator, explain }) => ({
  next: explain(() => iterator.next()),
  // Without a first read, the iterator of a stream of Node.js does not close it.
  return: pipe(
    () => body.destroy?.(),
    () => iterator.return(),
  ),
});

// The chunks of a stream, which is closed when its reader stops
// explain: a read => the same one with other errors
export const toChunksWith = (explain) => (body) => ({
  [Symbol.asyncIterator]: () =>
    pipe(
      body,
      all({
        body: identity,
        iterator: callProp(Symbol.asyncIterator),
        explain: () => explain,
      }),
      toIterator,
    ),
});

export const toChunks = toChunksWith(explainNetworkErrors);

// The Response of fetch refuses a body with these ones.
const isEmptyStatus = pipe(get("statusCode"), isIn([204, 205, 304]));

// Until it is read, even an empty body keeps its connection.
const drain = tap.if(
  and(isEmptyStatus, pipe(get("body"), isIterable)),
  pipe(get("body"), toChunks, Array.fromAsync),
);

// HTTP/2 has its status in the headers too, as ":status".
const isPseudoHeader = pipe(first, startsWith(":"));

const toResponse = pipe(
  get("response"),
  drain,
  all({
    // Bytes, a Blob or a stream, which is not read here
    body: switchCase(
      isEmptyStatus,
      null,
      pipe(get("body"), when(isIterable, toChunks)),
    ),
    status: get("statusCode"),
    headers: pipe(
      get("headers", {}),
      Object.entries,
      filterOut(isPseudoHeader),
      Object.fromEntries,
    ),
  }),
  ({ body, ...options }) => new Response(body, options),
);

const portOf = pipe(
  get("port"),
  unless(isEmpty, Number),
  when(isEmpty, undefined),
);

// tagKeys=a&tagKeys=b&x=1 => { tagKeys: ["a", "b"], x: "1" }
// A handler encodes it as the signature does.
const queryOf = ({ searchParams }) =>
  pipe(
    [...searchParams],
    groupBy(first),
    map(pipe(pluck("1"), when(eq(size, 1), first))),
    Object.fromEntries,
  );

const locationOf = all({
  protocol: get("protocol"),
  hostname: get("hostname"),
  port: portOf,
  path: get("pathname"),
  query: queryOf,
});

const isStream = pipe(get("body"), isIterable);

const isHttp2 = pipe(
  get("requestHandler.metadata.handlerProtocol", ""),
  includes("h2"),
);

// HTTP/2 has its own frames, and refuses this header.
const isChunked = and(
  isStream,
  not(get("headers.content-length")),
  not(isHttp2),
);

const addChunked = when(
  isChunked,
  assign({
    headers: pipe(get("headers"), set("transfer-encoding", "chunked")),
  }),
);

// As the AWS SDK, unless the input gives a length
const addLength = when(
  and(get("body"), not(isStream), pipe(get("headers.content-length"), isEmpty)),
  assign({
    headers: ({ headers, body }) => ({
      ...headers,
      "content-length": String(Buffer.byteLength(body)),
    }),
  }),
);

const toRequest = pipe(
  addChunked,
  addLength,
  omit(["requestHandler"]),
  ({ url, ...request }) => ({
    ...request,
    ...locationOf(url),
  }),
);

// fetch wants a web stream, and refuses the header expect.
const toFetchStream = pipe(
  assign({
    headers: pipe(get("headers"), omit(["expect"])),
    body: pipe(get("body"), Readable.toWeb),
  }),
  set("duplex", "half"),
);

// fetch computes the length of the bytes, and refuses another one.
const withoutLength = assign({
  headers: pipe(get("headers"), omit(["content-length"])),
});

// As fetch-http-handler of the AWS SDK
const timeoutError = (requestTimeout) =>
  Object.assign(
    new Error(`Request did not complete within ${requestTimeout} ms`),
    { name: "TimeoutError" },
  );

const startTimer = ({ controller, requestTimeout }) =>
  setTimeout(
    () => controller.abort(timeoutError(requestTimeout)),
    requestTimeout,
  );

const anySignal = ({ controller, options: { signal } }) =>
  AbortSignal.any([controller.signal, signal].filter(Boolean));

// { send, options, requestTimeout }: the time until the answer, without its body
const sendWithTimeout = pipe(
  assign({ controller: () => new AbortController() }),
  assign({ timer: startTimer, signal: anySignal }),
  tryCatch(
    ({ send, options, signal }) => send({ ...options, signal }),
    reject,
    pipe(get("timer"), clearTimeout),
  ),
);

export const fromFetch =
  (fetch) =>
  // eslint-disable-next-line riocuru/no-multiple-params -- The API of fetch.
  (url, options) =>
    pipe(
      options,
      all({
        requestTimeout: get("handlerOptions.requestTimeout"),
        options: pipe(
          omit(["handlerOptions"]),
          switchCase(isStream, toFetchStream, withoutLength),
        ),
        send: () => (options) => fetch(url, options),
      }),
      switchCase(get("requestTimeout"), sendWithTimeout, ({ send, options }) =>
        send(options),
      ),
    );

// The requestHandler of the AWS SDK => fetch
export const fromRequestHandler =
  (requestHandler) =>
  // eslint-disable-next-line riocuru/no-multiple-params -- The API of fetch.
  (url, { signal, handlerOptions, ...request }) =>
    pipe(
      { url, requestHandler, ...request },
      toRequest,
      (request) =>
        requestHandler.handle(request, {
          ...handlerOptions,
          abortSignal: signal,
        }),
      toResponse,
    );
