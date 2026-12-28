import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  pipe,
  all,
  get,
  omit,
  callProp,
  filter,
  forEach,
  last,
  pick,
} from "riocuru";
import { operations, s3, s3Presigner } from "@grucloud/aws-client-s3/all";
import { sign, signUrl } from "../../../src/sign.js";
import { config, expect } from "../../../test/mock.js";

const send = ({ reply, ...options }) =>
  s3({
    ...config,
    ...options,
    fetch: (...[url, request]) => pipe({ ...request, url }, reply),
  });

const answer = (body, options) => () => new Response(body, options);

const unexpected = () => assert.fail("unexpected request");

const refused = send({ reply: unexpected });

const Bucket = "my-bucket";
const Key = "dir/file.txt";

// The request of an operation, instead of its output
const requestOf = ({ options = {}, action, input, requests = [] }) =>
  pipe(
    input,
    (input) =>
      send({
        ...options,
        reply: pipe(
          (request) => void requests.push(request),
          () => new Response(),
        ),
      })(action, input),
    () => requests[0],
  );

test("S3 lists its operations", () => {
  assert.equal(operations.length, 114);
  assert.ok(Object.isFrozen(operations));
});

test("PutObject sends the bytes with their digest", () =>
  pipe(
    {
      action: "PutObject",
      input: { Bucket, Key, Body: "héllo", Metadata: { Name: "a" } },
    },
    requestOf,
    all({
      url: pipe(get("url"), String),
      method: get("method"),
      redirect: get("redirect"),
      body: pipe(get("body"), (bytes) => new TextDecoder().decode(bytes)),
      type: get("headers.content-type"),
      name: get("headers.x-amz-meta-name"),
      digest: get("headers.x-amz-content-sha256"),
    }),
    expect({
      url: "https://my-bucket.s3.eu-west-1.amazonaws.com/dir/file.txt?x-id=PutObject",
      method: "PUT",
      redirect: "manual",
      body: "héllo",
      type: "application/octet-stream",
      name: "a",
      digest:
        "3c48591d8d098a4538f5e013dfcf406e948eac4d3277b10bf614e295d6068179",
    }),
  ));

// The examples of https://docs.aws.amazon.com/AmazonS3/latest/API/sig-v4-header-based-auth.html
const signatures = [
  [
    "?lifecycle",
    "fea454ca298b7da1c68078a5d1bdbfbbe0d65c699e0f91ac7a200a0136783543",
  ],
  [
    "?max-keys=2&prefix=J",
    "34b48302e7b5fa45bde8084f4b7868a86f0a534bc59db6670ed5711ef69dc6f7",
  ],
];

// The signatures of @smithy/signature-v4, for the same request
const sameAsSdk = [
  [
    "?a=1&a%20=2",
    "c6848958ece4e30440e6861024fef4425186d9e2bf6f1d2b3a4c3917826630c7",
  ],
  [
    "?a=x=y",
    "427e7ae3a360570e7796d794e17de8875d312f1adff7140ef3991db26b026bb9",
  ],
  [
    "?a=b!'()*&a=/:",
    "a7e8bb278b50ca28ab87f0b49ad9089f72255b47b6fb7915759354e4c25e3e78",
  ],
  [
    "",
    "ab22d924fdb4a37740a8f02d140b184729fbd51c29454f150fc8562dd73ec37a",
    { "x-amz-meta-a": " a\t \tb\u00a0" },
  ],
];

const signed = ({ search, headers }) =>
  sign({
    method: "GET",
    url: new URL(search, "https://examplebucket.s3.amazonaws.com"),
    headers: {
      ...headers,
      "x-amz-content-sha256":
        "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
    },
    service: "s3",
    region: "us-east-1",
    credentials: {
      accessKeyId: "AKIAIOSFODNN7EXAMPLE",
      secretAccessKey: "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY",
    },
    date: new Date("2013-05-24T00:00:00Z"),
  });

const testSignatures = forEach(([search, signature, headers]) =>
  test(JSON.stringify({ search, headers }), () =>
    pipe(
      { search, headers },
      signed,
      get("authorization"),
      callProp("split", "Signature="),
      last,
      expect(signature),
    ),
  ),
);

describe("the signature is the one of the AWS documentation", () =>
  testSignatures(signatures));

describe("the signature is the one of the AWS SDK", () =>
  testSignatures(sameAsSdk));

const urlOf = ({ bucket = Bucket, key = Key, ...options }) =>
  pipe(
    {
      options,
      action: "GetObject",
      input: { Bucket: bucket, Key: key },
    },
    requestOf,
    get("url"),
    String,
    callProp("replace", "?x-id=GetObject", ""),
  );

const urls = [
  [
    "a dotted bucket is in the path",
    { bucket: "www.example.com" },
    "https://s3.eu-west-1.amazonaws.com/www.example.com/dir/file.txt",
  ],
  [
    "a custom endpoint has the bucket in the path",
    { endpoint: "https://localhost:9000" },
    "https://localhost:9000/my-bucket/dir/file.txt",
  ],
  [
    "the key is encoded, except its slashes",
    { key: "a b//é+(1)&'?~.txt" },
    "https://my-bucket.s3.eu-west-1.amazonaws.com/a%20b//%C3%A9%2B%281%29%26%27%3F~.txt",
  ],
];

describe("the URL", () =>
  pipe(
    urls,
    forEach(([name, options, url]) =>
      test(name, () => pipe(options, urlOf, expect(url))),
    ),
  ));

const wrongInputs = [
  ["DeleteObject", { Bucket }, /a value for Key/],
  ["DeleteObject", { Bucket, Key: "" }, /a value for Key/],
  ["DeleteBucket", {}, /a value for Bucket/],
  ["GetObject", { Bucket: 1, Key }, /a value for Bucket/],
  ["GetObject", { Bucket: "arn:aws:s3:::name", Key }, /access points/],
  ["GetObject", { Bucket: "a/b", Key }, /access points/],
  ["GetObject", { Bucket: "..", Key }, /access points/],
  ["GetObject", { Bucket, Key: "a/../b" }, /segments/],
  ["PutObject", { Bucket, Key, Body: 12 }, /Body/],
  ["PutObject", { Bucket, Key, Expires: "tomorrow" }, /Expires/],
  [
    "GetObjectAttributes",
    { Bucket, Key, ObjectAttributes: "ETag" },
    /ObjectAttributes/,
  ],
  [
    "DeleteObjects",
    { Bucket, Delete: { Objects: { Key } } },
    /Delete\.Objects/,
  ],
  [
    "DeleteObjects",
    { Bucket, Delete: { Objects: [{ Key }, null] } },
    /Delete\.Objects\.2/,
  ],
];

describe("a wrong input is refused before any request", () =>
  pipe(
    wrongInputs,
    forEach(([action, input, message]) =>
      test(`${action} ${JSON.stringify(input)}`, () =>
        assert.rejects(refused(action, input), { name: "TypeError", message })),
    ),
  ));

const checksumOf = (input) =>
  pipe(
    { action: "PutObject", input: { Bucket, Key, Body: "a", ...input } },
    requestOf,
    get("headers"),
    Object.entries,
    filter(([name]) => /checksum/.test(name)),
    Object.fromEntries,
  );

const SHA256 = "ypeBEsobvcr6wjGzmiPcTaeG7/gUfE5yuYB3ha/uSLs=";

const checksums = [
  ["is not sent when it is optional", {}, {}],
  [
    "is computed for SHA256",
    { ChecksumAlgorithm: "SHA256" },
    {
      "x-amz-sdk-checksum-algorithm": "SHA256",
      "x-amz-checksum-sha256": SHA256,
    },
  ],
  [
    "of the caller is kept",
    { ChecksumAlgorithm: "SHA256", ChecksumSHA256: "abc" },
    {
      "x-amz-sdk-checksum-algorithm": "SHA256",
      "x-amz-checksum-sha256": "abc",
    },
  ],
];

describe("the checksum", () =>
  pipe(
    checksums,
    forEach(([name, input, headers]) =>
      test(name, () => pipe(input, checksumOf, expect(headers))),
    ),
  ));

const required = [
  ["is computed when the operation needs it", {}, [true, undefined]],
  ["is not sent with the MD5", { ContentMD5: "abc" }, [false, "abc"]],
];

describe("the checksum of a policy", () =>
  pipe(
    required,
    forEach(([name, input, headers]) =>
      test(name, () =>
        pipe(
          {
            action: "PutBucketPolicy",
            input: { Bucket, Policy: "{}", ...input },
          },
          requestOf,
          get("headers"),
          all([
            pipe(get(["x-amz-checksum-sha256"]), Boolean),
            get(["content-md5"]),
          ]),
          expect(headers),
        ),
      ),
    ),
  ));

test("the spaces of a header are signed as S3 reads them", () =>
  pipe(
    {
      action: "PutObject",
      input: {
        Bucket,
        Key,
        ContentLength: 12,
        ContentDisposition: "a  b",
        CacheControl: "no-cache",
      },
    },
    requestOf,
    get("headers"),
    ({ authorization, ...headers }) => [
      authorization.includes("content-disposition;"),
      headers["content-disposition"],
      authorization.includes("cache-control"),
      headers["cache-control"],
      headers["content-length"],
    ],
    expect([true, "a  b", false, "no-cache", undefined]),
  ));

const objectAnswer = answer("abc", {
  headers: {
    etag: '"1"',
    "content-length": "3",
    "last-modified": "Fri, 02 Jan 2026 03:04:05 GMT",
    "x-amz-meta-name": "a",
    "x-amz-request-id": "id",
  },
});

test("GetObject gives bytes", () =>
  pipe(
    "GetObject",
    (action) => send({ reply: objectAnswer })(action, { Bucket, Key }),
    expect({
      ETag: '"1"',
      ContentLength: 3,
      LastModified: new Date("2026-01-02T03:04:05Z"),
      Metadata: { name: "a" },
      Body: Uint8Array.of(97, 98, 99),
      ContentType: "text/plain;charset=UTF-8",
      $metadata: { httpStatusCode: 200, requestId: "id" },
    }),
  ));

const outputs = [
  [
    "an empty location is us-east-1",
    "GetBucketLocation",
    '<LocationConstraint xmlns="http://s3.amazonaws.com/doc/2006-03-01/"/>',
    {},
  ],
  ["an answer may be empty", "GetBucketVersioning", null, {}],
  [
    "one element is still a list",
    "ListObjectsV2",
    "<ListBucketResult><IsTruncated>false</IsTruncated><Contents><Key>a</Key><Size>1</Size></Contents></ListBucketResult>",
    { IsTruncated: false, Contents: [{ Key: "a", Size: 1 }] },
  ],
];

describe("the output", () =>
  pipe(
    outputs,
    forEach(([name, action, body, output]) =>
      test(name, () =>
        pipe(
          action,
          (action) => send({ reply: answer(body) })(action, { Bucket }),
          omit(["$metadata"]),
          expect(output),
        ),
      ),
    ),
  ));

const error = (code) =>
  `<?xml version="1.0"?><Error><Code>${code}</Code><Message>Details</Message></Error>`;

const errors = [
  [
    "the code of S3 is the name",
    [error("NoSuchKey"), { status: 404 }],
    { name: "NoSuchKey", message: "Details" },
  ],
  [
    "HEAD has no body",
    [null, { status: 404 }],
    { name: "NotFound", message: "HTTP 404" },
  ],
  [
    "not modified",
    [null, { status: 304 }],
    { name: "ServiceError", message: "HTTP 304" },
  ],
  [
    "no message, on several lines",
    ["<Error>\n  <Code>Boom</Code>\n</Error>", { status: 400 }],
    { name: "Boom", message: "HTTP 400" },
  ],
  [
    "another region",
    [error("PermanentRedirect"), { status: 301 }],
    { name: "PermanentRedirect", message: "Details" },
  ],
  [
    "forbidden without a body",
    [null, { status: 403 }],
    { name: "ServiceError", message: "HTTP 403" },
  ],
  [
    "a proxy answers with HTML",
    ["<html><br></html>", { status: 502 }],
    { name: "ServiceError", message: /HTTP 502.*not valid XML/ },
  ],
];

describe("an error", () =>
  pipe(
    errors,
    forEach(([name, reply, expected]) =>
      test(name, () =>
        assert.rejects(
          send({ reply: answer(...reply) })("GetObject", { Bucket, Key }),
          expected,
        ),
      ),
    ),
  ));

test("CopyObject fails after the status 200", () =>
  assert.rejects(
    send({ reply: answer(error("InternalError")) })("CopyObject", {
      Bucket,
      Key,
      CopySource: "a/b",
    }),
    { name: "InternalError", message: "Details" },
  ));

const EXAMPLE_KEYS = {
  accessKeyId: "AKIAIOSFODNN7EXAMPLE",
  secretAccessKey: "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY",
};

// https://docs.aws.amazon.com/AmazonS3/latest/API/sigv4-query-string-auth.html
test("the signature of a URL is the one of the AWS documentation", () =>
  pipe(
    "https://examplebucket.s3.amazonaws.com/test.txt",
    (url) => ({
      method: "GET",
      url: new URL(url),
      service: "s3",
      region: "us-east-1",
      credentials: EXAMPLE_KEYS,
      date: new Date("2013-05-24T00:00:00Z"),
      expiresIn: 86400,
    }),
    signUrl,
    expect(
      "https://examplebucket.s3.amazonaws.com/test.txt?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=AKIAIOSFODNN7EXAMPLE%2F20130524%2Fus-east-1%2Fs3%2Faws4_request&X-Amz-Date=20130524T000000Z&X-Amz-Expires=86400&X-Amz-SignedHeaders=host&X-Amz-Signature=aeeed9bbccd4d02ee5c0109b86d86835f995330da4c265957d157751f604d404",
    ),
  ));

const presign = s3Presigner({
  ...config,
  credentials: { ...config.credentials, sessionToken: "a/b+c=" },
});

test("a signed URL has the token of the session", () =>
  pipe(
    "GetObject",
    (action) => presign(action, { Bucket, Key }, { expiresIn: 60 }),
    (url) => new URL(url),
    get("searchParams"),
    Object.fromEntries,
    pick(["x-id", "X-Amz-Expires", "X-Amz-Security-Token"]),
    expect({
      "x-id": "GetObject",
      "X-Amz-Expires": "60",
      "X-Amz-Security-Token": "a/b+c=",
    }),
  ));

test("a signed URL cannot have a header", () =>
  assert.rejects(presign("GetObject", { Bucket, Key, Range: "bytes=0-1" }), {
    name: "TypeError",
    message: /headers range/,
  }));

test("a signed URL can last seven days", () =>
  pipe(
    "GetObject",
    (action) => presign(action, { Bucket, Key }, { expiresIn: 7 * 24 * 3600 }),
    (url) => new URL(url),
    get("searchParams"),
    callProp("get", "X-Amz-Expires"),
    expect("604800"),
  ));

test("S3 rejects signed URL lifetimes beyond seven days", () =>
  assert.rejects(
    presign("GetObject", { Bucket, Key }, { expiresIn: 7 * 24 * 3600 + 1 }),
    /expir|week|604800/i,
  ));
