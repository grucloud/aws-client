import { createHash } from "node:crypto";
import {
  all,
  and,
  assign,
  callProp,
  eq,
  filterOut,
  first,
  get,
  isEmpty,
  keys,
  map,
  not,
  omit,
  or,
  pick,
  pipe,
  prepend,
  some,
  switchCase,
  unless,
  when,
} from "riocuru";
import { encodeCustomerKeys } from "./customerKey.js";
import { missing, toBytes } from "./query.js";
import { toPairs, toQueryPairs, toXml } from "./restXmlEncode.js";
import { toUrl } from "./restXmlUrl.js";
import { encodeUri, sha256 } from "./sign.js";

export { read } from "./restXmlDecode.js";

// The requests of the REST-XML protocol. See README.md for the format of the operations.

const DECLARATION = '<?xml version="1.0" encoding="UTF-8"?>';

const pairsOf = (section) =>
  pipe(
    all({ shape: get(["operation", "input", section]), input: get("input") }),
    toPairs,
  );

// "acl", "list-type=2" or "x-id=PutObject" are in the path of the operation.
const toQuery = pipe(
  all([
    get("operation.http.2", ""),
    pipe(
      all({ shape: get("operation.input.query"), input: get("input") }),
      toQueryPairs,
      map(([name, value]) => `${name}=${encodeUri(value)}`),
      callProp("join", "&"),
    ),
  ]),
  filterOut(isEmpty),
  callProp("join", "&"),
);

const metadataPairs = ({ operation, input }) =>
  pipe(operation, get("input.prefix", []), ([key, prefix]) =>
    pipe(
      input,
      get([key], {}),
      Object.entries,
      map(([name, value]) => [prefix + name, value]),
    ),
  );

const lowerCase = ([name, value]) => [name.toLowerCase(), String(value)];

const xmlBody = pipe(
  assign({ attributes: ({ namespace }) => ` xmlns="${namespace}"` }),
  toXml,
  prepend(DECLARATION),
  toBytes("XML"),
);

const fieldBody = pipe(
  ({ operation, namespace, input }) =>
    pipe(operation, get("input.payload"), ([path, type, name]) => ({
      path,
      type,
      name,
      value: input[path],
      namespace,
    })),
  xmlBody,
);

// SelectObjectContent: the fields which are not in the path nor in the headers
const inputBody = pipe(
  all({
    type: get("operation.input.body"),
    name: get("operation.input.root"),
    value: get("input"),
    namespace: get("namespace"),
  }),
  xmlBody,
);

const hasBody = get("operation.input.body");

const isXml = or(hasBody, get("operation.input.payload.2"));

const payloadName = get("operation.input.payload.0");

const payloadOf = pipe(
  all({ input: get("input"), key: payloadName }),
  ({ input, key }) => input[key],
);

const rawBody = pipe(
  all({ value: payloadOf, convert: pipe(payloadName, toBytes) }),
  ({ value, convert }) => convert(value),
);

const isStream = (value) => Symbol.asyncIterator in Object(value);

const toBody = switchCase(
  hasBody,
  inputBody,
  pipe(payloadOf, missing),
  undefined,
  // Only the v3 clients send a stream.
  and(get("checksum"), pipe(payloadOf, isStream)),
  payloadOf,
  isXml,
  fieldBody,
  rawBody,
);

const contentType = switchCase(
  isXml,
  "application/xml",
  eq(get("operation.input.payload.1"), 4),
  "application/octet-stream",
  "text/plain",
);

const defaultHeaders = switchCase(
  get("body"),
  pipe(contentType, (type) => [["content-type", type]]),
  () => [],
);

const toHeaders = pipe(
  all([defaultHeaders, pairsOf("headers"), metadataPairs]),
  callProp("flat"),
  map(lowerCase),
  Object.fromEntries,
);

const hasChecksum = pipe(
  get("headers"),
  keys,
  some(or(eq("content-md5"), callProp("startsWith", "x-amz-checksum-"))),
);

const ALGORITHM = "x-amz-sdk-checksum-algorithm";

const takesChecksum = eq(
  get(["operation", "input", "headers", "ChecksumAlgorithm:" + ALGORITHM]),
  0,
);

const hasOwnChecksum = pipe(
  get("headers"),
  keys,
  some(callProp("startsWith", "x-amz-checksum-")),
);

// ContentMD5 is enough for an operation which needs a checksum, but not when the input also
// asks for one.
const wantsChecksum = or(
  and(get("operation.checksum"), not(hasChecksum)),
  and(eq(get(["headers", ALGORITHM]), "SHA256"), not(hasOwnChecksum)),
);

// The algorithm of the input, or CRC32 as the AWS SDK does
const algorithmOf = switchCase(
  get(["headers", ALGORITHM]),
  get(["headers", ALGORITHM]),
  and(takesChecksum, or(get("operation.checksum"), get("checksum.isDefault"))),
  "CRC32",
  undefined,
);

const algorithmToCompute = switchCase(hasOwnChecksum, undefined, algorithmOf);

// The v3 clients give the function which computes the checksums.
const addAnyChecksum = pipe(
  assign({ algorithm: algorithmToCompute }),
  unless(
    not(get("algorithm")),
    pipe(
      assign({
        computed: ({ algorithm, body = "", checksum }) =>
          checksum.compute({
            algorithms: checksum.algorithms,
            algorithm,
            body,
          }),
      }),
      assign({
        // The ContentMD5 of the input is kept, as the AWS SDK does.
        headers: ({ headers, algorithm, computed }) => ({
          ...computed,
          ...headers,
          [ALGORITHM]: algorithm,
        }),
      }),
    ),
  ),
);

// S3 accepts any algorithm: this digest is already there for the signature.
const addChecksum = when(
  wantsChecksum,
  assign({
    headers: ({ headers, digest }) => ({
      ...headers,
      "x-amz-checksum-sha256": digest.toBase64(),
    }),
  }),
);

const isMd5 = eq(get("operation.checksum"), "md5");

const addMd5 = when(
  and(isMd5, not(hasChecksum)),
  assign({
    headers: ({ headers, body = "" }) => ({
      ...headers,
      "content-md5": createHash("md5").update(body).digest("base64"),
    }),
  }),
);

const withoutLength = pipe(get("headers"), omit(["content-length"]));

const withBytes = pipe(
  assign({ digest: ({ body = "" }) => sha256(body) }),
  switchCase(isMd5, addMd5, get("checksum"), addAnyChecksum, addChecksum),
  // fetch computes the length, and the requestHandler of a v3 client gets the one of the input.
  unless(get("checksum"), assign({ headers: withoutLength })),
  ({ headers, body, digest }) => ({
    headers: { ...headers, "x-amz-content-sha256": digest.toHex() },
    body,
  }),
);

const withStream = pipe(
  assign({
    // The one of the chunks is not the one of the object.
    headers: withoutLength,
    algorithm: algorithmToCompute,
    contentLength: get("input.ContentLength"),
  }),
  ({ checksum, ...request }) =>
    checksum.encodeUpload({ ...request, algorithms: checksum.algorithms }),
  pick(["headers", "body"]),
);

export const toRequest = pipe(
  assign({ input: pipe(get("input"), encodeCustomerKeys) }),
  assign({ template: get("operation.http.1"), query: toQuery, body: toBody }),
  assign({
    url: toUrl,
    headers: toHeaders,
  }),
  assign({
    signable: switchCase(pipe(get("body"), isStream), withStream, withBytes),
  }),
  ({ operation, url, signable }) => ({
    method: operation.http[0],
    url,
    ...signable,
  }),
);
