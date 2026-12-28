import "../../test/fakeAwsEnv.js";
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  all,
  assign,
  callProp,
  eq,
  first,
  forEach,
  get,
  map,
  noop,
  pick,
  pipe,
  pluck,
  reject,
  switchCase,
  tap,
  tryCatch,
  when,
} from "riocuru";
import * as sdk from "@aws-sdk/client-s3";
import * as ours from "@grucloud/aws-client-s3/v3";
import { createHandler, send } from "../../test/answer.js";
import { config, expect } from "../../test/mock.js";

// A function of the configuration may give another value to the next request.

const SETTINGS = {
  region: ["us-east-1", "eu-west-1", "us-east-1"],
  endpoint: ["https://a.test", "https://b.test"],
  useFipsEndpoint: [false, true],
  useDualstackEndpoint: [false, true],
  useAccelerateEndpoint: [false, true],
  forcePathStyle: [false, true],
  maxAttempts: [1, 3],
  requestChecksumCalculation: ["WHEN_REQUIRED", "WHEN_SUPPORTED"],
  responseChecksumValidation: ["WHEN_REQUIRED", "WHEN_SUPPORTED"],
  // These ones are read once.
  retryMode: ["standard", "adaptive"],
  credentials: [
    { accessKeyId: "FIRST", secretAccessKey: "a" },
    { accessKeyId: "SECOND", secretAccessKey: "b" },
  ],
};

const place = pipe(
  all({
    hostname: get("hostname"),
    path: get("path"),
    attempt: get(["headers", "amz-sdk-request"]),
    // The AWS SDK also sends the one of an empty body with some GET.
    checksum: switchCase(
      eq(get("method"), "PUT"),
      get(["headers", "x-amz-checksum-crc32"]),
      undefined,
    ),
    mode: get(["headers", "x-amz-checksum-mode"]),
    scope: pipe(
      get("headers.authorization"),
      callProp("match", /Credential=(\w+)\/\d+\/([^/]+)/),
      pick(["1", "2"]),
    ),
  }),
);

const COMMANDS = {
  put: ({ PutObjectCommand }) =>
    new PutObjectCommand({ Bucket: "bucket", Key: "key", Body: "abc" }),
  get: ({ GetObjectCommand }) =>
    new GetObjectCommand({ Bucket: "bucket", Key: "key" }),
};

const createClient = ({ library, name, state, requests, statusCode }) =>
  new library.S3Client({
    ...config,
    [name]: () => Promise.resolve(state.value),
    requestHandler: createHandler({ requests, statusCode }),
  });

const sendEach = ({ library, client, state, values }) =>
  pipe(
    values,
    map.series((value) =>
      pipe(
        ["put", "get"],
        tap(() => (state.value = value)),
        map.series(
          tryCatch((command) => client.send(COMMANDS[command](library)), noop),
        ),
      ),
    ),
  );

const observe = pipe(
  assign({ state: () => ({}), requests: () => [] }),
  assign({ client: createClient }),
  tap(sendEach),
  get("requests"),
  map(place),
);

const compare = (context) =>
  pipe(
    [ours, sdk],
    map((library) => observe({ ...context, library })),
    tap(([actual, expected]) =>
      assert.deepEqual(actual, expected, JSON.stringify(context)),
    ),
    first,
  );

test("the functions of the configuration are called as the AWS SDK does", () =>
  pipe(
    SETTINGS,
    Object.entries,
    forEach(([name, values]) => compare({ name, values })),
  ));

test("the strategy keeps the first maxAttempts, as the AWS SDK does", () =>
  pipe(
    { name: "maxAttempts", values: [2, 1], statusCode: 500 },
    compare,
    pluck("attempt"),
    expect([
      "attempt=1; max=2",
      "attempt=2; max=2",
      "attempt=1; max=2",
      "attempt=2; max=2",
      "attempt=1; max=1",
      "attempt=2; max=1",
      "attempt=1; max=1",
      "attempt=2; max=1",
    ]),
  ));

test("the next request goes to the new region", () =>
  pipe(
    { name: "region", values: ["us-east-1", "eu-west-1"] },
    compare,
    pluck("hostname"),
    expect([
      "bucket.s3.us-east-1.amazonaws.com",
      "bucket.s3.us-east-1.amazonaws.com",
      "bucket.s3.eu-west-1.amazonaws.com",
      "bucket.s3.eu-west-1.amazonaws.com",
    ]),
  ));

const failOnce = (answers = [new Error("not yet"), "eu-west-1"]) =>
  pipe(
    () => answers.shift(),
    when((answer) => answer instanceof Error, reject),
  );

const listBuckets = (client) =>
  pipe({}, (input) => new ours.ListBucketsCommand(input), send(client));

test("a function which fails is called again by the next request", () =>
  pipe(
    { requests: [] },
    ({ requests }) =>
      new ours.S3Client({
        ...config,
        region: failOnce(),
        requestHandler: createHandler({ requests }),
      }),
    tap((client) =>
      assert.rejects(listBuckets(client), { message: "not yet" }),
    ),
    listBuckets,
    get("$metadata.httpStatusCode"),
    expect(200),
  ));

const SESSION = `<CreateSessionResult><Credentials><AccessKeyId>SESSION</AccessKeyId><SecretAccessKey>s</SecretAccessKey><SessionToken>t</SessionToken><Expiration>2099-01-01T00:00:00Z</Expiration></Credentials></CreateSessionResult>`;

const deleteObject = (client) =>
  pipe(
    { Bucket: "b--usw2-az1--x-s3", Key: "key" },
    (input) => new ours.DeleteObjectCommand(input),
    send(client),
  );

test("the sessions of S3 are kept while the configuration is the same", () =>
  pipe(
    [],
    tap((requests) =>
      pipe(
        createHandler({ requests, body: SESSION }),
        (requestHandler) =>
          new ours.S3Client({
            ...config,
            region: () => "us-west-2",
            requestHandler,
          }),
        tap(deleteObject),
        deleteObject,
      ),
    ),
    pluck("method"),
    expect(["GET", "DELETE", "DELETE"]),
  ));
