import "../../test/fakeAwsEnv.js";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { promisify } from "node:util";
import { gzip } from "node:zlib";
import { describe, mock, test } from "node:test";
import {
  assign,
  callProp,
  forEach,
  get,
  identity,
  lt,
  map,
  objOf,
  pipe,
  reject,
  set,
  switchCase,
  tap,
  tryCatch,
} from "riocuru";
import { S3 } from "@grucloud/aws-client-s3/v3";
import { SNS } from "@grucloud/aws-client-sns/v3";
import { config, expect } from "../../test/mock.js";
import { withRetries } from "../v3Retry.js";

// The checksums of "hello", checked with the AWS SDK
const CHECKSUMS = {
  crc32: "NhCmhg==",
  crc32c: "mnG7TA==",
  crc64nvme: "M3eFcAZSQlc=",
  sha1: "qvTGHdzF6KLavt4PO0gs2a6pQ00=",
  sha256: "LPJNul+wow4m6DsqxbninhsWHlwfp0JecwQzYpOLmCQ=",
  sha512: createHash("sha512").update("hello").digest("base64"),
  md5: createHash("md5").update("hello").digest("base64"),
};

const toHeaders = ([name, value]) => ({ ["x-amz-checksum-" + name]: value });

const OBJECT = { Bucket: "b", Key: "k" };

const mockFetch = ({ headers, body = "hello" }) =>
  mock.fn(() => new Response(body, { headers }));

const readBody = tryCatch(
  pipe(callProp("transformToString"), objOf("text")),
  pipe(get("message"), objOf("error")),
);

// Reads an object => { text or error, mode }
const readObject = pipe(
  assign({ fetch: mockFetch }),
  assign({
    client: ({ fetch, options }) => new S3({ ...config, fetch, ...options }),
  }),
  assign({
    result: pipe(
      ({ client, input }) => client.getObject({ ...OBJECT, ...input }),
      get("Body"),
      readBody,
    ),
  }),
  ({ fetch, result }) => ({
    ...result,
    mode: fetch.mock.calls[0]?.arguments[1].headers["x-amz-checksum-mode"],
  }),
);

const isMismatch = ({ error }) => assert.match(error, /^Checksum mismatch/);

const hello = { text: "hello", mode: "ENABLED" };

const WRONG = { "x-amz-checksum-crc32": "AAAAAA==" };

const GZIP = { ...WRONG, "content-encoding": "gzip" };

describe("the checksum of an object", () => {
  test("is verified for each algorithm", () =>
    pipe(
      CHECKSUMS,
      Object.entries,
      map(toHeaders),
      map(objOf("headers")),
      tap(pipe(map(readObject), forEach(expect(hello)))),
      map(set("body", "hellO")),
      map(readObject),
      forEach(isMismatch),
    ));

  test("has the error of the AWS SDK", () =>
    pipe(
      { headers: WRONG },
      readObject,
      get("error"),
      expect(
        'Checksum mismatch: expected "AAAAAA==" but received "NhCmhg==" in response header "x-amz-checksum-crc32".',
      ),
    ));

  test("is verified for an empty object", () =>
    pipe(
      // The checksum of no bytes is 0.
      { headers: { "x-amz-checksum-crc32": "AAAAAA==" }, body: null },
      readObject,
      expect({ text: "", mode: "ENABLED" }),
    ));

  test("is not verified for the parts of an object, or an unknown algorithm", () =>
    pipe(
      [
        { "x-amz-checksum-crc32": "AAAAAA==-3" },
        { "x-amz-checksum-xxhash64": "AAAAAA==" },
        {},
      ],
      map(objOf("headers")),
      map(readObject),
      forEach(expect(hello)),
    ));

  test("is not verified for the bytes that fetch decompresses", () =>
    pipe({ headers: GZIP }, readObject, expect(hello)));

  test("is verified for the compressed bytes of a requestHandler", () =>
    pipe(
      "hello",
      promisify(gzip),
      (body) => ({ statusCode: 200, headers: GZIP, body }),
      objOf("response"),
      (answer) => ({ options: { requestHandler: { handle: () => answer } } }),
      readObject,
      isMismatch,
    ));

  test("is only verified on demand with WHEN_REQUIRED", () =>
    pipe(
      {
        headers: WRONG,
        options: { responseChecksumValidation: "when_required" },
      },
      tap(pipe(readObject, expect({ text: "hello", mode: undefined }))),
      set("input", { ChecksumMode: "ENABLED" }),
      readObject,
      isMismatch,
    ));

  test("is not asked for HeadObject, which has no body", () =>
    pipe(
      { body: "" },
      mockFetch,
      tap((fetch) => new S3({ ...config, fetch }).headObject(OBJECT)),
      ({ mock }) => mock.calls[0].arguments[1].headers,
      get(["x-amz-checksum-mode"]),
      expect(undefined),
    ));
});

// No time between the attempts
mock.method(Math, "random", () => 0);

const MINUTE = 60e3;

const HOUR = 60 * MINUTE;

const now = () => new Date().toUTCString();

// "20261227T030405Z"
const toTime = pipe(
  callProp("replace", /^(....)(..)(..)T(..)(..)(..)Z$/, "$1-$2-$3T$4:$5:$6Z"),
  Date.parse,
);

const isWrong = pipe(
  get(["request", "headers", "x-amz-date"]),
  toTime,
  (time) => Math.abs(time - Date.now()),
  lt(5 * MINUTE),
);

const refuse =
  (code) =>
  ({ headers }) =>
    new Response(
      `<ErrorResponse><Error><Code>${code}</Code></Error></ErrorResponse>`,
      { status: 403, headers },
    );

const answerFor = switchCase(
  isWrong,
  refuse("SignatureDoesNotMatch"),
  ({ headers }) => new Response("<ListTopicsResponse/>", { headers }),
);

// AWS, which checks the time of the requests
const checkTime =
  (headers) =>
  // eslint-disable-next-line riocuru/no-multiple-params -- The API of fetch.
  (url, request) =>
    answerFor({ request, headers: { date: now(), ...headers } });

const denied = pipe(
  () => ({ headers: { date: now() } }),
  refuse("AccessDenied"),
);

const createSns = pipe(
  assign({ fetch: ({ answer }) => mock.fn(answer) }),
  assign({
    sns: ({ answer, ...options }) =>
      new SNS({
        ...config,
        clock: () => new Date(Date.now() - HOUR),
        ...options,
      }),
  }),
);

const countAttempts = pipe(
  get("sns"),
  tryCatch(callProp("listTopics", {}), identity),
  get("$metadata.attempts"),
);

// The attempts of two requests of the same client, one after the other
const listTwice = pipe(
  createSns,
  assign({ first: countAttempts }),
  assign({ second: countAttempts }),
  ({ first, second }) => [first, second],
);

// Each answer takes half an hour.
const slowClock = pipe(
  () => ({ time: Date.now() - HOUR }),
  (state) => ({
    clock: () => new Date(state.time),
    // eslint-disable-next-line riocuru/no-multiple-params -- The API of fetch.
    answer: (url, request) =>
      pipe(
        state,
        tap(() => (state.time += HOUR / 2)),
        () => checkTime()(url, request),
      ),
  }),
);

describe("the clock of a v3 client", () => {
  test("is corrected after the first error, for all the next requests", () =>
    pipe({}, checkTime, objOf("answer"), listTwice, expect([2, 1])));

  test("does not send a refused request again once it is corrected", () =>
    pipe({ answer: denied }, listTwice, expect([2, 1])));

  test("needs a date which is not from a cache, and can be left as it is", () =>
    pipe(
      [
        { headers: { age: "10" } },
        { headers: { date: "" } },
        { disableClockSkewCorrection: true },
      ],
      map(assign({ answer: pipe(get("headers"), checkTime) })),
      map(listTwice),
      forEach(expect([1, 1])),
    ));

  test("needs an answer in less than 15 minutes", () =>
    pipe({}, slowClock, listTwice, expect([1, 1])));
});

const answerStatus = (status) => () =>
  new Response("<ErrorResponse/>", { status });

const countRequests = pipe(
  objOf("answer"),
  createSns,
  tap(({ sns }) =>
    pipe(
      { length: 60 },
      Array.from,
      map(() => countAttempts({ sns })),
    ),
  ),
  ({ fetch }) => fetch.mock.calls.length,
);

const down = () => reject({ $metadata: { httpStatusCode: 503 } });

const ok = () => ({});

const retryOnce = ({ quota, answers }) =>
  withRetries({ quota, maxAttempts: 2, send: () => answers.shift()() });

describe("the quota of retries", () => {
  test("stops the retries of a service which is down", () =>
    pipe(
      [503, 429],
      map(answerStatus),
      map(countRequests),
      // 60 requests, and 500 / 14 or 500 / 5 retries
      expect([60 + 35, 60 + 100]),
    ));

  test("comes back with the successes", () =>
    pipe(
      { quota: { capacity: 20 }, answers: [down, ok, ok] },
      tap(retryOnce),
      tap(retryOnce),
      get("quota.capacity"),
      // 14 for the retry which succeeds, 1 for the other request
      expect(21),
    ));
});
