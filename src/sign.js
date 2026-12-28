import {
  filter,
  last,
  pipe,
  filterOut,
  isEmpty,
  isIn,
  isString,
  or,
  unless,
  switchCase,
  all,
  prepend,
  assign,
  eq,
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

// A session of S3 Express has another name for its token.
const TOKEN = "X-Amz-Security-Token";

const tokenHeader = pipe(get("tokenName", TOKEN), callProp("toLowerCase"));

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
      assign({
        [tokenHeader(credentials)]: credentials.sessionToken,
      }),
    ),
  );

const toHexCode = (character) => character.charCodeAt(0).toString(16);

const percentEncode = pipe(toHexCode, callProp("toUpperCase"), prepend("%"));

// Everything but the letters, the digits and -._~
export const encodeUri = pipe(
  encodeURIComponent,
  callProp("replace", /[!'()*]/g, (character) => percentEncode(character)),
);

// The same encoding for a text which has it already, or not
const encodeAgain = pipe(decodeURIComponent, encodeUri);

// ?acl&prefix=a => acl=&prefix=a, sorted by name, then by value. A tab comes before all
// the encoded characters: "a" is before "a%20".
const canonicalQuery = pipe(
  callProp("slice", 1),
  callProp("split", "&"),
  filterOut(isEmpty),
  map(
    pipe(
      callProp("split", /=(.*)/s),
      ([name, value = ""]) => [name, value],
      map(encodeAgain),
      callProp("join", "\t"),
    ),
  ),
  callProp("sort"),
  map(callProp("replace", "\t", "=")),
  callProp("join", "&"),
);

const canonicalValue = pipe(
  String,
  callProp("replace", /[ \t\r\n]+/g, " "),
  callProp("replace", /^ | $/g, ""),
);

// The path is already encoded, and all the services but S3 encode it again, without the
// empty segments.
const canonicalPath = switchCase(
  pipe(get("service"), isIn(["s3", "s3express"])),
  get("url.pathname"),
  pipe(
    get("url.pathname"),
    callProp("replace", /\/{2,}/g, "/"),
    encodeUri,
    callProp("replaceAll", "%2F", "/"),
  ),
);

// The signature of { method, service, url, headers, names, payloadHash, time, scope, signedHeaders, signDigest }
const signRequest = ({
  method,
  service,
  url,
  headers,
  names,
  payloadHash,
  time,
  scope,
  signedHeaders,
  signDigest,
}) =>
  pipe(
    names,
    map((name) => name + ":" + canonicalValue(headers[name]) + "\n"),
    callProp("join", ""),
    (lines) => [
      method,
      canonicalPath({ service, url }),
      canonicalQuery(url.search),
      lines,
      signedHeaders,
      payloadHash,
    ],
    callProp("join", "\n"),
    hash,
    (digest) => [algorithm, time, scope, digest],
    callProp("join", "\n"),
    signDigest,
  );

const withAuthorization = ({
  headers,
  credentials,
  scope,
  signedHeaders,
  signed,
}) => ({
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
});

const withScope = pipe(
  assign({
    time: pipe(
      get("date"),
      callProp("toISOString"),
      callProp("replace", /[:-]|\.\d{3}/g, ""),
    ),
  }),
  assign({ day: ({ time }) => time.slice(0, 8) }),
  assign({
    scope: ({ day, region, service }) =>
      pipe([day, region, service, "aws4_request"], callProp("join", "/")),
    signDigest: signature,
  }),
);

// A proxy may change these ones. The list is the one of the AWS SDK, and content-length: fetch writes it.
const UNSIGNED = [
  "authorization",
  "cache-control",
  "connection",
  "content-length",
  "expect",
  "from",
  "keep-alive",
  "max-forwards",
  "pragma",
  "referer",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
  "user-agent",
  "x-amzn-trace-id",
];

const isUnsigned = or(isIn(UNSIGNED), callProp("match", /^(proxy|sec)-/));

const withSignature = pipe(
  assign({
    names: pipe(get("headers"), keys, filterOut(isUnsigned), callProp("sort")),
  }),
  assign({ signedHeaders: pipe(get("names"), callProp("join", ";")) }),
  assign({ signed: signRequest }),
);

const payloadHashOf = ({ headers, body = "" }) =>
  pipe(
    headers,
    get([PAYLOAD_HASH]),
    unless(Boolean, () => hash(body)),
  );

// The headers of a request, with its signature
export const sign = pipe(
  withScope,
  assign({ headers: requestHeaders, payloadHash: payloadHashOf }),
  withSignature,
  withAuthorization,
);

const separatorOf = pipe(get("search"), switchCase(isEmpty, "?", "&"));

const urlParameters = ({ credentials, scope, time, expiresIn }) => ({
  "X-Amz-Algorithm": algorithm,
  "X-Amz-Credential": `${credentials.accessKeyId}/${scope}`,
  "X-Amz-Date": time,
  "X-Amz-Expires": expiresIn,
  [credentials.tokenName ?? TOKEN]: credentials.sessionToken,
  "X-Amz-SignedHeaders": "host",
});

const withParameters = ({ url, ...request }) =>
  pipe(
    request,
    urlParameters,
    Object.entries,
    filter(last),
    map(([name, value]) => `${name}=${encodeURIComponent(value)}`),
    callProp("join", "&"),
    (query) => new URL(`${url}${separatorOf(url)}${query}`),
  );

// The URL of a request without headers nor body, with its signature: { url, method, expiresIn, … } => text
export const signUrl = pipe(
  withScope,
  assign({
    url: withParameters,
    headers: ({ url }) => ({ host: url.host }),
    payloadHash: get("payloadHash", "UNSIGNED-PAYLOAD"),
  }),
  withSignature,
  ({ url, signed }) => `${url}&X-Amz-Signature=${signed}`,
);

const withQuery = ({ host, parameters }) =>
  pipe(
    parameters,
    Object.entries,
    map(([name, value]) => `${name}=${encodeUri(value)}`),
    callProp("join", "&"),
    (query) => new URL(`https://${host}/?${query}`),
  );

// The signed URL of a request of AWS Query, which a service sends to another region:
// { host, parameters, region, service, credentials, date } => text
export const signQueryUrl = pipe(
  assign({
    method: "GET",
    expiresIn: 3600,
    payloadHash: pipe(get("body", ""), hash),
    url: withQuery,
  }),
  signUrl,
);
