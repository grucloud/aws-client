import "../../../test/fakeAwsEnv.js";
import assert from "node:assert/strict";
import { test } from "node:test";
import { Readable } from "node:stream";
import {
  all,
  callProp,
  filter,
  first,
  forEach,
  get,
  map,
  noop,
  pipe,
  tap,
  tryCatch,
} from "riocuru";
import * as sdk from "@aws-sdk/client-s3";
import * as bindings from "@grucloud/aws-client-s3";
import * as v3 from "@grucloud/aws-client-s3/v3";
import { config } from "../../../test/mock.js";
import { byName } from "../../../test/model.js";

const s3 = byName(bindings)(bindings.s3);

// S3 needs the key of a customer in base64 with its MD5. As with the AWS SDK, the key is a text
// or bytes, and the client does the rest.

const KEY = "0123456789abcdef0123456789abcdef";

const BYTES = new TextEncoder().encode(KEY);

const BASE64 = BYTES.toBase64();

// The bytes of the key are a part of a larger buffer.
const inside = new Uint8Array([0, ...BYTES, 0]).subarray(1, 33);

const OBJECT = { Bucket: "my-bucket", Key: "a" };

const PART = { ...OBJECT, PartNumber: 1, UploadId: "id" };

const SSECustomerAlgorithm = "AES256";

const KEYS = [
  KEY,
  BASE64,
  BYTES,
  BYTES.buffer,
  inside,
  new DataView(BYTES.buffer),
  // The base64 of 24 bytes is a text like another one.
  "MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3",
  "é not in base64",
];

const INPUTS = [
  ...KEYS.map((SSECustomerKey) => ["GetObject", { ...OBJECT, SSECustomerKey }]),
  ["HeadObject", { ...OBJECT, SSECustomerAlgorithm, SSECustomerKey: KEY }],
  // The MD5 is computed again.
  ["PutObject", { ...OBJECT, SSECustomerKey: KEY, SSECustomerKeyMD5: "old" }],
  ["UploadPart", { ...PART, SSECustomerKey: BYTES }],
  [
    "UploadPartCopy",
    { ...PART, CopySource: "b/c", CopySourceSSECustomerKey: KEY },
  ],
  [
    "CopyObject",
    {
      ...OBJECT,
      CopySource: "b/c",
      CopySourceSSECustomerKey: BASE64,
      SSECustomerKey: "another",
    },
  ],
  // No key, no header
  ["GetObject", { ...OBJECT, SSECustomerKey: "" }],
  ["GetObject", OBJECT],
];

const isCustomerHeader = pipe(first, callProp("includes", "customer"));

const headersOf = pipe(
  get("headers"),
  Object.entries,
  map(([name, value]) => [name.toLowerCase(), value]),
  filter(isCustomerHeader),
  Object.fromEntries,
);

const answer = () => ({
  response: { statusCode: 200, headers: {}, body: Readable.from([]) },
});

const keepIn = (requests) => (request) => requests.push(request);

const sendWith =
  ({ S3Client, ...library }) =>
  ({ action, input, requests }) =>
    new S3Client({
      ...config,
      requestHandler: { handle: pipe(tap(keepIn(requests)), answer) },
    }).send(new library[`${action}Command`](input));

const plainFetch = (requests) =>
  pipe(
    (...args) => args,
    get(1),
    keepIn(requests),
    () => new Response(),
  );

const sendPlain = ({ action, input, requests }) =>
  s3({ ...config, fetch: plainFetch(requests) })(action, input);

const observe =
  (send) =>
  ([action, input]) =>
    pipe(
      { action, input, requests: [] },
      // An empty answer is an error for CopyObject.
      tap(tryCatch(send, noop)),
      get("requests.0"),
      headersOf,
    );

const observeSdk = observe(sendWith(sdk));

const observeV3 = observe(sendWith(v3));

const compare = pipe(
  all([observeSdk, observeV3, observe(sendPlain)]),
  ([expected, ...results]) =>
    results.forEach((actual) => assert.deepEqual(actual, expected)),
);

test("the key of a customer is sent as the AWS SDK does", () =>
  pipe(INPUTS, forEach(compare)));

test("the key is in base64, with its MD5", () =>
  pipe(
    ["GetObject", { ...OBJECT, SSECustomerKey: KEY }],
    observeV3,
    (headers) =>
      assert.deepEqual(headers, {
        "x-amz-server-side-encryption-customer-key": BASE64,
        "x-amz-server-side-encryption-customer-key-md5":
          "hRasmdxgYDKV3nvbahU1MA==",
      }),
  ));
