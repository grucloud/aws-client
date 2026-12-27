import {
  all,
  and,
  get,
  isEmpty,
  isIn,
  pipe,
  reject,
  switchCase,
  tryCatch,
  unless,
  when,
} from "riocuru";

// The Response of fetch refuses a body with these ones.
const isEmptyStatus = pipe(get("statusCode"), isIn([204, 205, 304]));

const readBody = pipe(
  ({ body }) => Array.fromAsync(body ?? []),
  (chunks) => new Blob(chunks),
);

const toResponse = pipe(
  get("response"),
  all({
    body: switchCase(isEmptyStatus, null, readBody),
    status: get("statusCode"),
    headers: get("headers"),
  }),
  ({ body, ...options }) => new Response(body, options),
);

const portOf = pipe(
  get("port"),
  unless(isEmpty, Number),
  when(isEmpty, undefined),
);

// The query is already encoded, and signed: it stays in the path.
const toRequest = ({ url, method, headers, body }) => ({
  method,
  headers,
  body,
  protocol: url.protocol,
  hostname: url.hostname,
  port: portOf(url),
  path: url.pathname + url.search,
  query: {},
});

// The requestHandler of the AWS SDK => fetch
export const fromRequestHandler =
  (requestHandler) =>
  // eslint-disable-next-line riocuru/no-multiple-params -- The API of fetch.
  (url, { signal, ...request }) =>
    pipe(
      { url, ...request },
      toRequest,
      (request) => requestHandler.handle(request, { abortSignal: signal }),
      toResponse,
    );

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
