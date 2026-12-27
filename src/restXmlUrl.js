import {
  all,
  and,
  assign,
  callProp,
  get,
  includes,
  isEmpty,
  isString,
  map,
  not,
  or,
  pipe,
  prepend,
  reject,
  some,
  switchCase,
  unless,
  when,
} from "riocuru";

// The URL of a request to S3

const fail = (message) => () => reject(new TypeError(message));

const toHex = (character) => character.charCodeAt(0).toString(16);

const percentEncode = pipe(toHex, callProp("toUpperCase"), prepend("%"));

// Everything but the letters, the digits and -._~
export const encodeUri = pipe(
  encodeURIComponent,
  callProp("replace", /[!'()*]/g, (character) => percentEncode(character)),
);

const encodePath = pipe(
  callProp("split", "/"),
  map((segment) => encodeUri(segment)),
  callProp("join", "/"),
  prepend("/"),
);

// The certificate of S3 does not cover a bucket with a dot in its name.
const isHostName = (bucket) => /^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(bucket);

// An ARN, or the name of a directory bucket, needs another endpoint.
const isUnsupported = (bucket) => /[:/?#@\\]|--x-s3$|^\.{1,2}$/.test(bucket);

const isDots = (segment) => /^\.{1,2}$/.test(segment);

// Without its key, DeleteObject would be DeleteBucket.
const checkText = (name) =>
  when(or(not(isString), isEmpty), fail(`Expected a value for ${name}`));

const checkBucket = pipe(
  checkText("Bucket"),
  when(
    isUnsupported,
    fail("Expected the name of a bucket, without access points"),
  ),
);

// A URL cannot have these segments: the request would be for another key.
const checkKey = pipe(
  checkText("Key"),
  when(
    pipe(callProp("split", "/"), some(isDots)),
    fail('Expected a Key without the segments "." and ".."'),
  ),
);

const labelOf = ({ label, field, check }) =>
  switchCase(
    pipe(get("template"), includes(label)),
    pipe(get(["input", field]), check),
    "",
  );

const inHost = and(not(get("isCustom")), pipe(get("bucket"), isHostName));

const toHost = switchCase(
  inHost,
  ({ bucket, url }) => `${bucket}.${url.host}`,
  get("url.host"),
);

const bucketPath = switchCase(
  or(inHost, pipe(get("bucket"), isEmpty)),
  "",
  pipe(get("bucket"), encodeUri, prepend("/")),
);

const keyPath = pipe(get("key"), unless(isEmpty, encodePath));

// { template: "/{Bucket}/{Key+}", input, url, isCustom, query } => URL
export const toUrl = pipe(
  assign({
    bucket: labelOf({ label: "{Bucket}", field: "Bucket", check: checkBucket }),
    key: labelOf({ label: "{Key+}", field: "Key", check: checkKey }),
  }),
  all({
    protocol: get("url.protocol"),
    host: toHost,
    bucket: bucketPath,
    key: keyPath,
    query: pipe(get("query"), unless(isEmpty, prepend("?"))),
  }),
  ({ protocol, host, bucket, key, query }) =>
    new URL(`${protocol}//${host}${bucket}${key}${query}`),
);
