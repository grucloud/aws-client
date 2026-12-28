import {
  all,
  and,
  append,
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
import { encodeUri } from "./sign.js";
import { isDots, toPath } from "./restPath.js";
import { joinPath, prefixOf } from "./url.js";

// The URL of a request to S3, or to another service with the REST-XML protocol

const fail = (message) => () => reject(new TypeError(message));

const encodePath = pipe(
  callProp("split", "/"),
  map((segment) => encodeUri(segment)),
  callProp("join", "/"),
  prepend("/"),
);

// The certificate of S3 does not cover a bucket with a dot in its name.
export const isHostName = (bucket) =>
  /^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(bucket);

// An ARN needs another endpoint.
const isUnsupported = (bucket) => /[:/?#@\\]|^\.{1,2}$/.test(bucket);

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

// 127.0.0.1 or [::1]: an address cannot have a bucket before it.
const isAddress = pipe(get("url.hostname"), (name) =>
  /^\[|^\d+(\.\d+){3}$/.test(name),
);

const inHost = and(
  not(get("isCustom")),
  not(isAddress),
  pipe(get("bucket"), isHostName),
);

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

const withBucketPath = and(not(inHost), not(pipe(get("bucket"), isEmpty)));

// The one of the endpoint. As in the AWS SDK, it only loses its last / before a bucket.
const prefixPath = pipe(
  all({ prefix: pipe(get("url"), prefixOf), isTrimmed: withBucketPath }),
  switchCase(
    get("isTrimmed"),
    ({ prefix }) => prefix.replace(/\/$/, ""),
    get("prefix"),
  ),
);

const keyPath = pipe(get("key"), unless(isEmpty, encodePath));

// As in the AWS SDK: /bucket/ without a key
const pathOf = ({ bucket, key }) =>
  pipe(key, when(isEmpty, "/"), prepend(bucket));

const addQuery = ({ query }) =>
  unless(() => isEmpty(query), append("?" + query));

// Route 53 has its fields in the path as they are.
const plainUrl = pipe(
  all({
    url: get("url"),
    path: (request) => pipe(request, toPath, addQuery(request)),
  }),
  joinPath,
);

const bucketUrl = pipe(
  assign({
    bucket: labelOf({ label: "{Bucket}", field: "Bucket", check: checkBucket }),
    key: labelOf({ label: "{Key+}", field: "Key", check: checkKey }),
  }),
  all({
    protocol: get("url.protocol"),
    host: toHost,
    prefix: prefixPath,
    bucket: bucketPath,
    key: keyPath,
    query: pipe(get("query"), unless(isEmpty, prepend("?"))),
  }),
  ({ protocol, host, prefix, bucket, key, query }) =>
    new URL(`${protocol}//${host}${prefix}${pathOf({ bucket, key })}${query}`),
);

// The templates of S3: "/", "/{Bucket}" and "/{Bucket}/{Key+}"
const isBucket = pipe(get("template"), (template) =>
  /^\/($|\{Bucket\})/.test(template),
);

// { template, operation, input, url, isCustom, query } => URL
export const toUrl = switchCase(isBucket, bucketUrl, plainUrl);
