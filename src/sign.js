import {
  pipe,
  all,
  prepend,
  assign,
  when,
  get,
  keys,
  map,
  callProp,
} from "riocuru";

const encoder = new TextEncoder();

const bytes = (text) => encoder.encode(text);

const hex = (buffer) => new Uint8Array(buffer).toHex();

const hash = pipe(bytes, (data) => crypto.subtle.digest("SHA-256", data), hex);

const hmac = (text) =>
  pipe(
    (raw) =>
      crypto.subtle.importKey(
        "raw",
        raw,
        { name: "HMAC", hash: "SHA-256" },
        false,
        ["sign"],
      ),
    (key) => crypto.subtle.sign("HMAC", key, bytes(text)),
  );

const algorithm = "AWS4-HMAC-SHA256";

const signature =
  ({ credentials, day, region, service }) =>
  (stringToSign) =>
    pipe(
      credentials,
      get("secretAccessKey"),
      prepend("AWS4"),
      bytes,
      hmac(day),
      hmac(region),
      hmac(service),
      hmac("aws4_request"),
      hmac(stringToSign),
      hex,
    );

export const contentType = "application/x-www-form-urlencoded; charset=utf-8";

const requestHeaders = ({ url, time, credentials }) =>
  pipe(
    url,
    all({
      "content-type": contentType,
      host: get("host"),
      "x-amz-date": time,
    }),
    when(
      () => credentials.sessionToken,
      assign({ "x-amz-security-token": credentials.sessionToken }),
    ),
  );

const authorize = ({
  body,
  url,
  headers,
  names,
  time,
  scope,
  credentials,
  signedHeaders,
  signDigest,
}) =>
  pipe(
    body,
    hash,
    (digest) => [
      "POST",
      url.pathname,
      "",
      pipe(
        names,
        map((name) => name + ":" + headers[name] + "\n"),
        callProp("join", ""),
      ),
      signedHeaders,
      digest,
    ],
    callProp("join", "\n"),
    hash,
    (digest) => [algorithm, time, scope, digest],
    callProp("join", "\n"),
    signDigest,
    (signed) => ({
      ...headers,
      authorization:
        algorithm +
        " Credential=" +
        credentials.accessKeyId +
        "/" +
        scope +
        ", SignedHeaders=" +
        signedHeaders +
        ", Signature=" +
        signed,
    }),
  );

export const sign = pipe(
  assign({
    time: pipe(
      get("date"),
      callProp("toISOString"),
      callProp("replace", /[:-]|\.\d{3}/g, ""),
    ),
  }),
  assign({ day: ({ time }) => time.slice(0, 8), headers: requestHeaders }),
  assign({
    names: pipe(get("headers"), keys, callProp("sort")),
    scope: ({ day, region, service }) =>
      pipe([day, region, service, "aws4_request"], callProp("join", "/")),
    signDigest: signature,
  }),
  assign({ signedHeaders: pipe(get("names"), callProp("join", ";")) }),
  authorize,
);
