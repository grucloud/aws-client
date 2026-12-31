import "../../test/fakeAwsEnv.js";
import assert from "node:assert/strict";
import { createReadStream, open } from "node:fs";
import { rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import { after, before, describe, test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { promisify } from "node:util";
import {
  all,
  assign,
  callProp,
  eq,
  first,
  forEach,
  get,
  identity,
  lt,
  map,
  objOf,
  pick,
  pipe,
  tap,
  match,
} from "riocuru";
import * as sdk from "@aws-sdk/client-s3";
import * as own from "@grucloud/aws-client-s3/v3";
import { config, expect, withLibrary } from "../../test/mock.js";
import { withServer } from "../../test/server.js";

const OBJECT = { Bucket: "b", Key: "k" };

const HEADERS = [
  "content-encoding",
  "content-length",
  "content-type",
  "expect",
  "transfer-encoding",
  "x-amz-checksum-crc32",
  "x-amz-content-sha256",
  "x-amz-decoded-content-length",
  "x-amz-sdk-checksum-algorithm",
  "x-amz-trailer",
];

const createClient = ({ library = own, endpoint, options }) =>
  new library.S3({ ...config, endpoint, forcePathStyle: true, ...options });

// { endpoint, library, input, createBody, options, signal } => the output
const upload = pipe(
  assign({
    client: createClient,
    input: ({ input, createBody }) => ({
      ...OBJECT,
      Body: createBody(),
      ...input,
    }),
  }),
  ({ client, input, signal }) =>
    client.putObject(input, { abortSignal: signal }),
);

// The requests of an upload
const requestsOf = (context) =>
  withServer({
    run: ({ endpoint, requests }) =>
      pipe({ ...context, endpoint }, upload, () => requests),
  });

const LIBRARIES = [own, sdk];

const toComparable = pipe(
  first,
  all({ headers: pipe(get("headers"), pick(HEADERS)), body: get("body") }),
);

const isSame = ({ expected, ...context }) =>
  pipe(
    LIBRARIES,
    map(pipe(withLibrary(context), requestsOf)),
    map(toComparable),
    ([request, sdkRequest]) => {
      assert.deepEqual(request, sdkRequest);
      assert.partialDeepStrictEqual(request, expected);
    },
  );

const HELLO = [Buffer.from("hello world")];

const createText = () => Readable.from(HELLO);

const createEmpty = () => Readable.from([]);

const SMALL_CHUNKS = Array(1000).fill(Buffer.alloc(100));

const TRAILER =
  "b\r\nhello world\r\n0\r\nx-amz-checksum-crc32:DUoRhQ==\r\n\r\n";

const LENGTH = { ContentLength: 11 };

const CASES = {
  "with its checksum at the end": {
    input: LENGTH,
    createBody: createText,
    expected: {
      headers: {
        "content-encoding": "aws-chunked",
        "transfer-encoding": "chunked",
        "x-amz-content-sha256": "STREAMING-UNSIGNED-PAYLOAD-TRAILER",
        "x-amz-decoded-content-length": "11",
        "x-amz-trailer": "x-amz-checksum-crc32",
      },
      body: TRAILER,
    },
  },
  "with its own encoding": {
    input: { ...LENGTH, ContentEncoding: "gzip" },
    createBody: createText,
    expected: { headers: { "content-encoding": "gzip,aws-chunked" } },
  },
  "with another algorithm": {
    input: { ...LENGTH, ChecksumAlgorithm: "SHA1" },
    createBody: createText,
    expected: { headers: { "x-amz-trailer": "x-amz-checksum-sha1" } },
  },
  "as it is with the checksum of the input": {
    input: { ...LENGTH, ChecksumCRC32: "DUoRhQ==" },
    createBody: createText,
    expected: {
      headers: {
        "content-length": "11",
        "x-amz-content-sha256": "UNSIGNED-PAYLOAD",
      },
      body: "hello world",
    },
  },
  "as it is without a checksum": {
    input: LENGTH,
    options: { requestChecksumCalculation: "WHEN_REQUIRED" },
    createBody: createText,
    expected: { headers: { "content-length": "11" }, body: "hello world" },
  },
  "when it is empty": {
    input: { ContentLength: 0 },
    createBody: createEmpty,
    expected: { body: "0\r\nx-amz-checksum-crc32:AAAAAA==\r\n\r\n" },
  },
};

// 3 MB
const SIZE = 3 * 1024 * 1024;

describe("a stream is sent", () => {
  pipe(
    CASES,
    Object.entries,
    forEach(([name, context]) => test(name, () => isSame(context))),
  );

  test("in chunks that S3 accepts", () =>
    pipe(
      {
        input: { ContentLength: 100_000 },
        createBody: () => Readable.from(SMALL_CHUNKS),
      },
      requestsOf,
      get("0.body"),
      match(/^[0-9a-f]+(?=\r\n\0)/gm),
      // 65600 bytes, then 34400
      expect(["10040", "8660"]),
    ));
});

const file = join(tmpdir(), `aws-client-${process.pid}`);

const decodedLength = (value) => ({
  headers: { "x-amz-decoded-content-length": value },
});

const readDescriptor = (options) => () => createReadStream(null, options);

const LAST_BYTES = { start: SIZE - 5 };

const readFrom = (options) => () => createReadStream(file, options);

describe("the length of a file is known", () => {
  before(() => writeFile(file, Buffer.alloc(SIZE, "a")));

  after(() => rm(file));

  test("from its path", () =>
    isSame({
      createBody: readFrom(),
      // S3 may refuse a large object before its bytes are sent.
      expected: {
        headers: {
          expect: "100-continue",
          "x-amz-decoded-content-length": String(SIZE),
        },
      },
    }));

  test("for a part of it", () =>
    isSame({
      createBody: readFrom({ start: 5, end: 14 }),
      expected: decodedLength("10"),
    }));

  test("until its end", () =>
    pipe(
      { options: {} },
      assign({ createBody: () => readFrom(LAST_BYTES) }),
      requestsOf,
      first,
      get(["headers", "x-amz-decoded-content-length"]),
      expect("5"),
    ));

  test("from its descriptor", () =>
    pipe(
      file,
      promisify(open),
      objOf("fd"),
      all({ createBody: readDescriptor }),
      requestsOf,
      first,
      get(["headers", "x-amz-decoded-content-length"]),
      expect(String(SIZE)),
    ));
});

const CRC32 = { "x-amz-checksum-crc32": "DUoRhQ==" };

const createBlob = () => new Blob(HELLO);

// It has no size.
const readDevice = () => createReadStream("/dev/null");

const BUFFERED = [
  { createBody: createText, headers: CRC32 },
  { createBody: createBlob, headers: CRC32 },
  { createBody: pipe(createBlob, callProp("stream")), headers: CRC32 },
  { createBody: readDevice, body: "" },
  {
    createBody: createText,
    input: { ...LENGTH, ChecksumAlgorithm: "MD5" },
    headers: { "content-md5": "XrY7u+Ae7tCTyyK7j1rNww==" },
  },
];

const isBuffered = ({ headers = {}, body = "hello world", ...context }) =>
  pipe(context, requestsOf, first, (request) =>
    assert.partialDeepStrictEqual(request, { headers, body }),
  );

// S3 refuses a stream without a length: the AWS SDK fails.
test("a stream without a length is read before it is sent", () =>
  pipe(BUFFERED, forEach(isBuffered)));

const FETCH = { fetch: globalThis.fetch };

test("fetch sends a stream too", () =>
  pipe(
    [
      { input: LENGTH, body: TRAILER },
      {
        input: { ...LENGTH, ChecksumCRC32: "DUoRhQ==" },
        body: "hello world",
      },
      // fetch does not accept the header expect.
      { input: { ContentLength: SIZE }, body: TRAILER },
    ],
    forEach(({ input, body }) =>
      pipe(
        { input, createBody: createText, options: FETCH },
        requestsOf,
        get("0.body"),
        expect(body),
      ),
    ),
  ));

// 5 seconds of data. The state has the number of chunks which are read.
const slowChunks = async function* (state) {
  for (; lt(state.count, 250)(); state.count++) {
    // eslint-disable-next-line riocuru/no-imperative-control-flow -- A slow source of a stream
    await delay(20);
    yield Buffer.alloc(10);
  }
};

const slowUpload = pipe(
  () => ({ count: 0 }),
  all({ state: identity, body: pipe(slowChunks, Readable.from) }),
);

const ABORTED = { name: "AbortError", message: "Request aborted" };

const abortSoon = pipe(
  () => new AbortController(),
  tap((controller) => {
    setTimeout(() => controller.abort(), 100);
  }),
  get("signal"),
);

// As with the AWS SDK, the stream belongs to the caller.
const checkCancelled = ({ body, state, max, requests }) => {
  assert.ok(lt(state.count, max)());
  assert.equal(body.destroyed, false);
  assert.deepEqual(requests, []);
};

const isCancelled = ({ createSignal, max, input }) =>
  withServer({
    run: ({ endpoint, requests }) =>
      pipe(
        { max, requests, endpoint, input },
        (context) => ({ ...context, ...slowUpload() }),
        assign({
          signal: () => createSignal(),
          createBody:
            ({ body }) =>
            () =>
              body,
        }),
        tap((context) => assert.rejects(() => upload(context), ABORTED)),
        tap(checkCancelled),
        get("body"),
        callProp("destroy"),
      ),
  });

const LENGTHS = {
  "a length": { ContentLength: 2500 },
  "no length": {},
};

describe("an upload is cancelled at once", () => {
  pipe(
    LENGTHS,
    Object.entries,
    forEach(([name, input]) =>
      test(`with ${name}`, () =>
        pipe(
          [
            { createSignal: () => AbortSignal.abort(), max: 2 },
            { createSignal: abortSoon, max: 20 },
          ],
          forEach(({ createSignal, max }) =>
            isCancelled({ createSignal, max, input }),
          ),
        )),
    ),
  );
});

const failingStream = () =>
  new Readable({
    read() {
      this.destroy(new Error("disk"));
    },
  });

const FAILING = [
  { input: LENGTH },
  { input: LENGTH, options: FETCH },
  { signal: new AbortController().signal },
];

test("an upload fails with the error of its stream", () =>
  pipe(
    FAILING,
    forEach((context) =>
      assert.rejects(
        () => requestsOf({ ...context, createBody: failingStream }),
        { message: "disk" },
      ),
    ),
  ));

const isOnlyAttempt = pipe(get("$metadata.attempts"), eq(1));

test("a stream is sent once, since it is read once", () =>
  withServer({
    status: 503,
    run: ({ endpoint, requests }) =>
      pipe(
        { endpoint, input: LENGTH, createBody: createText },
        (context) => assert.rejects(() => upload(context), isOnlyAttempt),
        () => assert.equal(requests.length, 1),
      ),
  }));

const START = Buffer.alloc(70_000);

// Its end comes after the server has its start.
const createHalves = async function* (received) {
  yield START;
  yield pipe(received, get("promise"), () => HELLO[0]);
};

const uploadHalves = ({ endpoint, received }) =>
  pipe(
    {
      endpoint,
      input: { ContentLength: 70_011 },
      createBody: () => pipe(received, createHalves, Readable.from),
    },
    upload,
  );

const waitForServer = ({ promise, resolve }) => ({
  onData: resolve,
  run: ({ endpoint }) =>
    pipe({ endpoint, received: { promise } }, uploadHalves),
});

test("a stream is sent while it is read", () =>
  pipe(
    null,
    () => Promise.withResolvers(),
    waitForServer,
    withServer,
    get("$metadata.httpStatusCode"),
    expect(200),
  ));
