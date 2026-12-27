import {
  pipe,
  filterOut,
  isEmpty,
  isString,
  unless,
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

const digest = (data) => crypto.subtle.digest("SHA-256", data);

export const sha256 = pipe(
  when(isString, bytes),
  digest,
  (buffer) => new Uint8Array(buffer),
);

const hash = pipe(sha256, callProp("toHex"));

const PAYLOAD_HASH = "x-amz-content-sha256";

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

const requestHeaders = ({ url, headers, time, credentials }) =>
  pipe(
    url,
    all({
      host: get("host"),
      "x-amz-date": time,
    }),
    (signed) => ({ ...headers, ...signed }),
    when(
      () => credentials.sessionToken,
      assign({ "x-amz-security-token": credentials.sessionToken }),
    ),
  );

// ?acl&prefix=a => acl=&prefix=a, sorted
const canonicalQuery = pipe(
  callProp("slice", 1),
  callProp("split", "&"),
  filterOut(isEmpty),
  map(callProp("split", "=")),
  callProp("sort"),
  map(([name, value = ""]) => `${name}=${value}`),
  callProp("join", "&"),
);

const canonicalValue = pipe(
  String,
  callProp("trim"),
  callProp("replace", / +/g, " "),
);

const authorize = ({
  method,
  body = "",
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
    headers,
    get([PAYLOAD_HASH]),
    unless(Boolean, () => hash(body)),
    (digest) => [
      method,
      url.pathname,
      canonicalQuery(url.search),
      pipe(
        names,
        map((name) => name + ":" + canonicalValue(headers[name]) + "\n"),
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
