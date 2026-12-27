import "../../test/fakeAwsEnv.js";
import assert from "node:assert/strict";
import { once } from "node:events";
import http from "node:http";
import { Readable } from "node:stream";
import { describe, mock, test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import {
  all,
  assign,
  callProp,
  filter,
  first,
  forEach,
  get,
  identity,
  lte,
  map,
  pick,
  pipe,
  pluck,
  tap,
  tryCatch,
} from "riocuru";
import * as sdkEc2 from "@aws-sdk/client-ec2";
import * as sdkLambda from "@aws-sdk/client-lambda";
import * as sdkS3 from "@aws-sdk/client-s3";
import * as sdkSns from "@aws-sdk/client-sns";
import { NodeHttpHandler } from "@grucloud/node-http-handler";
import * as ec2 from "@grucloud/aws-client-ec2/v3";
import * as lambda from "@grucloud/aws-client-lambda/v3";
import * as s3 from "@grucloud/aws-client-s3/v3";
import * as sns from "@grucloud/aws-client-sns/v3";
import { config, expect } from "../../test/mock.js";

// The same request with our client and with the AWS SDK
const LIBRARIES = {
  EC2: [ec2, sdkEc2],
  Lambda: [lambda, sdkLambda],
  S3: [s3, sdkS3],
  SNS: [sns, sdkSns],
};

const EMPTY_XML = "<R><ListTopicsResult/></R>";

const createHandler = ({
  statusCode = 200,
  headers = {},
  body = EMPTY_XML,
}) => ({
  metadata: {},
  handle: mock.fn(() => ({
    response: { statusCode, headers, body: Readable.from([Buffer.from(body)]) },
  })),
});

const outcomeOf = tryCatch(
  ({ client, command }) => client.send(command),
  identity,
);

// => { request, output }, where the output may be an error
const call =
  ({ service, action, input = {}, answer = {}, options }) =>
  (library) =>
    pipe(
      answer,
      createHandler,
      (requestHandler) => ({
        requestHandler,
        client: new library[service + "Client"]({
          ...config,
          maxAttempts: 1,
          requestHandler,
          ...options,
        }),
        command: new library[action + "Command"](input),
      }),
      assign({ output: outcomeOf }),
      ({ requestHandler, output }) => ({
        output,
        request: requestHandler.handle.mock.calls[0]?.arguments[0],
      }),
    );

const callBoth = (context) =>
  pipe(LIBRARIES, get([context.service]), map(call(context)));

const OBJECT = { Bucket: "b", Key: "k" };

const isChecksum = pipe(
  first,
  callProp(
    "match",
    /^(content-md5|x-amz-sdk-checksum-algorithm|x-amz-checksum-(?!mode))/,
  ),
);

const checksumsOf = pipe(
  get("request.headers"),
  Object.entries,
  filter(isChecksum),
  Object.fromEntries,
);

const sameChecksums = ({ expected, ...context }) =>
  pipe(
    { service: "S3", action: "PutObject", ...context },
    callBoth,
    map(checksumsOf),
    expect([expected, expected]),
  );

const crc32 = all({
  "x-amz-sdk-checksum-algorithm": () => "CRC32",
  "x-amz-checksum-crc32": identity,
});

const body = "123456789";

const PUT = { ...OBJECT, Body: body };

const withAlgorithm = ([ChecksumAlgorithm, name, value]) => ({
  input: { ...PUT, ChecksumAlgorithm },
  expected: {
    "x-amz-sdk-checksum-algorithm": ChecksumAlgorithm,
    [name]: value,
  },
});

const TAGGING = {
  action: "PutBucketTagging",
  input: { Bucket: "b", Tagging: { TagSet: [{ Key: "a", Value: "b" }] } },
  expected: crc32("G7PpbQ=="),
};

const WHEN_REQUIRED = { requestChecksumCalculation: "WHEN_REQUIRED" };

const DEFAULTS = [
  { input: PUT, expected: crc32("y/Q5Jg==") },
  { input: OBJECT, expected: crc32("AAAAAA==") },
  {
    action: "UploadPart",
    input: { ...OBJECT, UploadId: "u", PartNumber: 1, Body: "abc" },
    expected: crc32("NSRBwg=="),
  },
  // Neither has a checksum in the model of S3.
  { action: "CreateMultipartUpload", input: OBJECT, expected: {} },
  { action: "GetObject", input: OBJECT, expected: {} },
];

const GIVEN = [
  {
    input: { ...PUT, ChecksumSHA256: "abc" },
    expected: { "x-amz-checksum-sha256": "abc" },
  },
  {
    input: { ...PUT, ContentMD5: "abc" },
    expected: { "content-md5": "abc", ...crc32("y/Q5Jg==") },
  },
];

const ON_DEMAND = [
  { input: PUT, expected: {} },
  {
    input: { ...PUT, ChecksumAlgorithm: "CRC32" },
    expected: crc32("y/Q5Jg=="),
  },
  TAGGING,
];

describe("the checksum of a request of S3", () => {
  test("is a CRC32 by default", () => pipe(DEFAULTS, forEach(sameChecksums)));

  test("has the algorithm of the input", () =>
    pipe(
      [
        ["CRC32C", "x-amz-checksum-crc32c", "4waSgw=="],
        ["CRC64NVME", "x-amz-checksum-crc64nvme", "rosUhgp5mIg="],
        ["SHA1", "x-amz-checksum-sha1", "98O8HYCOBHMq32eZZczDTKeuNEE="],
        [
          "SHA256",
          "x-amz-checksum-sha256",
          "FeKw08M4keuw8e9gnsQZQgwg4yDOlMZfvIwzEkSOsiU=",
        ],
        ["MD5", "content-md5", "JfnnlDI7RTiF9RgfG2JNCw=="],
      ],
      map(withAlgorithm),
      forEach(sameChecksums),
    ));

  test("is the one of the input when it is given", () =>
    pipe(GIVEN, forEach(sameChecksums)));

  test("is only computed when S3 needs it, or on demand, with WHEN_REQUIRED", () =>
    pipe(
      ON_DEMAND,
      map(assign({ options: () => WHEN_REQUIRED })),
      forEach(sameChecksums),
    ));

  test("is refused with an algorithm that the AWS SDK does not compute", () =>
    pipe(
      {
        service: "S3",
        action: "PutObject",
        input: { ...PUT, ChecksumAlgorithm: "SHA512" },
      },
      callBoth,
      forEach(({ request, output }) => {
        assert.equal(request, undefined);
        assert.match(
          output.message,
          /^The checksum algorithm "SHA512" is not supported by the client\. Select one of CRC32,CRC32C,CRC64NVME,SHA1,SHA256/,
        );
      }),
    ));
});

const paramsOf = pipe(
  get("request.body"),
  (body) => new URLSearchParams(String(body)),
  Object.fromEntries,
);

const sameParams = ({ expected, ...context }) =>
  pipe(context, callBoth, map(paramsOf), expect([expected, expected]));

test("an empty list is only sent by the services which have one", () =>
  pipe(
    [
      {
        service: "EC2",
        action: "DescribeInstances",
        input: { InstanceIds: [], Filters: [{ Name: "a", Values: [] }] },
        expected: {
          Action: "DescribeInstances",
          Version: "2016-11-15",
          "Filter.1.Name": "a",
        },
      },
      {
        service: "SNS",
        action: "TagResource",
        input: { ResourceArn: "a", Tags: [] },
        expected: {
          Action: "TagResource",
          Version: "2010-03-31",
          ResourceArn: "a",
          Tags: "",
        },
      },
    ],
    forEach(sameParams),
  ));

const sameQuery = ({ expected, ...context }) =>
  pipe(
    context,
    callBoth,
    map(pipe(get("request"), pick(["path", "query"]))),
    expect([expected, expected]),
  );

const FUNCTION = "arn:aws:lambda:eu-west-1:1:function:f";

const UNTAG = {
  service: "Lambda",
  action: "UntagResource",
  input: { Resource: FUNCTION, TagKeys: ["a b", "c/d+é"] },
};

const QUERIES = [
  {
    ...UNTAG,
    expected: {
      path: "/2017-03-31/tags/" + encodeURIComponent(FUNCTION),
      query: { tagKeys: ["a b", "c/d+é"] },
    },
  },
  {
    service: "Lambda",
    action: "ListFunctions",
    input: { Marker: "a b/c+é", MaxItems: 5 },
    expected: {
      path: "/2015-03-31/functions",
      query: { Marker: "a b/c+é", MaxItems: "5" },
    },
  },
  {
    service: "S3",
    action: "GetObjectAcl",
    input: OBJECT,
    expected: { path: "/b/k", query: { acl: "" } },
  },
];

test("a requestHandler gets the query apart from the path", () =>
  pipe(QUERIES, forEach(sameQuery)));

const IDS = {
  "x-amz-request-id": "id",
  "x-amz-id-2": "extended",
  "x-amz-cf-id": "cf",
};

const METADATA = {
  requestId: "id",
  extendedRequestId: "extended",
  cfId: "cf",
  attempts: 1,
  totalRetryDelay: 0,
};

const sameMetadata = ({ statusCode, ...context }) =>
  pipe(
    context,
    assign({
      answer: ({ answer }) => ({ headers: IDS, ...answer, statusCode }),
    }),
    callBoth,
    pluck("output.$metadata"),
    expect([
      { ...METADATA, httpStatusCode: statusCode },
      { ...METADATA, httpStatusCode: statusCode },
    ]),
  );

test("the ids of the headers are in $metadata", () =>
  pipe(
    [
      { service: "S3", action: "HeadBucket", input: { Bucket: "b" } },
      { service: "EC2", action: "DescribeInstances" },
      { service: "SNS", action: "ListTopics" },
      { service: "Lambda", action: "ListFunctions", answer: { body: "{}" } },
    ],
    forEach((context) =>
      pipe(
        [200, 403],
        map((statusCode) => ({ ...context, statusCode })),
        forEach(sameMetadata),
      ),
    ),
  ));

const listen = callProp("listen", 0, "127.0.0.1");

const waitForServer = (server) => once(server, "listening");

// A server which keeps the URLs and the size of the bodies
const createServer = pipe(
  assign({
    server: ({ requests }) =>
      http.createServer((request, response) =>
        pipe(
          request,
          callProp("toArray"),
          (chunks) => {
            requests.push({
              url: request.url,
              size: Buffer.concat(chunks).length,
            });
          },
          () => response.end(),
        ),
      ),
  }),
  tap(pipe(get("server"), listen, waitForServer)),
  assign({
    endpoint: ({ server }) => `http://127.0.0.1:${server.address().port}`,
  }),
);

const withServer = (run) =>
  pipe(
    { requests: [] },
    createServer,
    tryCatch(run, undefined, ({ server }) => {
      server.closeAllConnections();
      server.close();
    }),
  );

test("NodeHttpHandler sends the query which is signed", () =>
  withServer(({ endpoint, requests }) =>
    pipe(
      { ...config, endpoint },
      assign({ requestHandler: () => new NodeHttpHandler() }),
      (options) => new lambda.Lambda(options),
      callProp("untagResource", UNTAG.input),
      () => requests[0].url.split("?")[1],
      expect("tagKeys=a%20b&tagKeys=c%2Fd%2B%C3%A9"),
    ),
  ));

const CHUNKS = Array(250).fill(Buffer.alloc(10));

// 5 seconds of data. The progress has the number of chunks which are read.
const slowChunks = async function* (progress) {
  for (const chunk of CHUNKS) {
    // eslint-disable-next-line riocuru/no-imperative-control-flow -- A slow source of a stream
    await delay(20);
    progress.count += 1;
    yield chunk;
  }
};

const slowStream = pipe(get("progress"), slowChunks, Readable.from);

const upload = ({ endpoint, signal, Body }) =>
  new s3.S3({ ...config, endpoint, forcePathStyle: true }).putObject(
    { ...OBJECT, Body },
    { abortSignal: signal },
  );

const ABORTED = { name: "AbortError", message: "Request aborted" };

const isCancelled = ({ createSignal, max }) =>
  withServer(({ endpoint, requests }) =>
    pipe(
      { endpoint, progress: { count: 0 } },
      assign({ Body: slowStream, signal: () => createSignal() }),
      tap((context) => assert.rejects(() => upload(context), ABORTED)),
      tap(({ Body, progress }) => {
        assert.ok(lte(progress.count, max)());
        assert.equal(Body.destroyed, false);
        assert.deepEqual(requests, []);
      }),
      get("Body"),
      callProp("destroy"),
    ),
  );

const abortLater = pipe(
  () => new AbortController(),
  tap((controller) => {
    setTimeout(() => controller.abort(), 100);
  }),
  get("signal"),
);

const WORDS = ["abc", "def"].map((word) => Buffer.from(word));

const failingStream = () =>
  new Readable({
    read() {
      this.destroy(new Error("disk"));
    },
  });

const uploadWithSignal = ({ endpoint, createBody }) =>
  pipe(
    { endpoint },
    assign({
      Body: () => createBody(),
      signal: () => new AbortController().signal,
    }),
    upload,
  );

describe("the upload of a stream to S3", () => {
  test("is not started when it is already cancelled", () =>
    isCancelled({ createSignal: () => AbortSignal.abort(), max: 1 }));

  test("stops when it is cancelled", () =>
    isCancelled({ createSignal: abortLater, max: 20 }));

  test("ends with a signal which is not aborted", () =>
    withServer(({ endpoint, requests }) =>
      pipe(
        { endpoint, createBody: () => Readable.from(WORDS) },
        uploadWithSignal,
        () => requests,
        pluck("size"),
        expect([6]),
      ),
    ));

  test("fails with the error of the stream", () =>
    withServer(({ endpoint }) =>
      assert.rejects(
        () => uploadWithSignal({ endpoint, createBody: failingStream }),
        { message: "disk" },
      ),
    ));
});
