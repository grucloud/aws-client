import "../../test/fakeAwsEnv.js";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { Readable } from "node:stream";
import { describe, test } from "node:test";
import { Xxh3_128, Xxh3_64, Xxh64 } from "@aws-sdk/checksums/xxh";
import {
  assign,
  callProp,
  first,
  forEach,
  get,
  keys,
  map,
  objOf,
  pick,
  pipe,
  tap,
  tryCatch,
  slice,
} from "riocuru";
import * as sdk from "@aws-sdk/client-s3";
import * as own from "@grucloud/aws-client-s3/v3";
import { config, expect, withLibrary } from "../../test/mock.js";
import { withServer } from "../../test/server.js";

const OBJECT = { Bucket: "b", Key: "k" };

// What the AWS SDK needs for these algorithms
const checksumAlgorithms = {
  XXHASH64: Xxh64,
  XXHASH3: Xxh3_64,
  XXHASH128: Xxh3_128,
};

const CLIENTS = [
  { library: sdk, options: { checksumAlgorithms } },
  { library: own, options: { checksumAlgorithms } },
  { library: own },
];

const HEADERS = [
  "content-encoding",
  "x-amz-content-sha256",
  "x-amz-sdk-checksum-algorithm",
  "x-amz-trailer",
  "x-amz-checksum-xxhash64",
  "x-amz-checksum-xxhash3",
  "x-amz-checksum-xxhash128",
  "x-amz-checksum-sha512",
];

const createClient = ({ library, endpoint, options }) =>
  new library.S3({ ...config, endpoint, forcePathStyle: true, ...options });

const upload = pipe(
  assign({ client: createClient, Body: ({ createBody }) => createBody() }),
  ({ client, input, Body }) => client.putObject({ ...OBJECT, ...input, Body }),
);

const put = (context) =>
  withServer({
    run: ({ endpoint, requests }) =>
      pipe(
        { ...context, endpoint },
        upload,
        () => requests,
        first,
        pick(["headers", "body"]),
        assign({ headers: pipe(get("headers"), pick(HEADERS)) }),
      ),
  });

const samePut = (context) =>
  pipe(
    CLIENTS,
    map((client) => put({ ...client, ...context })),
    ([expected, ...actual]) => pipe(actual, forEach(expect(expected))),
  );

const BODIES = [() => "hello", () => Readable.from([Buffer.from("hello")])];

test("XXHASH is sent as with the AWS SDK, for bytes and for a stream", () =>
  pipe(
    checksumAlgorithms,
    keys,
    forEach((ChecksumAlgorithm) =>
      pipe(
        BODIES,
        forEach((createBody) =>
          samePut({
            input: { ChecksumAlgorithm, ContentLength: 5 },
            createBody,
          }),
        ),
      ),
    ),
  ));

test("SHA512 is sent too", () =>
  pipe(
    {
      library: own,
      input: { ChecksumAlgorithm: "SHA512" },
      createBody: () => "hello",
    },
    put,
    get(["headers", "x-amz-checksum-sha512"]),
    expect(createHash("sha512").update("hello").digest("base64")),
  ));

// An object with these checksums
const createHandler = ({ headers }) => ({
  handle: pipe(
    () => [Buffer.from("hello")],
    Readable.from,
    (body) => ({ statusCode: 200, headers: { ...headers }, body }),
    objOf("response"),
  ),
});

const read = pipe(
  assign({ requestHandler: createHandler }),
  ({ library, options, requestHandler }) =>
    new library.S3({ ...config, ...options, requestHandler }),
  callProp("getObject", OBJECT),
  get("Body"),
  tryCatch(callProp("transformToString"), get("message")),
);

const WRONG = "AAAAAA==";

// From the first to the last one which is verified
const PRIORITY = ["sha256", "sha1", "crc32", "crc32c", "crc64nvme"];

const HEADER = "x-amz-checksum-";

const wrongFrom = (index) =>
  pipe(
    PRIORITY,
    slice(index),
    callProp("reverse"),
    map((name) => [`${HEADER}${name}`, WRONG]),
    Object.fromEntries,
  );

describe("the checksum of an object which has several ones", () =>
  PRIORITY.forEach((name, index) =>
    test(`is ${name}, as with the AWS SDK`, () =>
      pipe(
        [sdk, own],
        map((library) => read({ library, headers: wrongFrom(index) })),
        tap(([expected, actual]) => assert.equal(actual, expected)),
        forEach((message) =>
          assert.ok(message.endsWith(`"${HEADER}${name}".`)),
        ),
      )),
  ));

// eslint-disable-next-line riocuru/no-class -- The AWS SDK creates it with new.
class Fixed {
  update() {}

  digest() {
    return Promise.resolve(Buffer.from("fixed"));
  }
}

const FIXED = [Buffer.from("fixed").toString("base64"), WRONG];

test("checksumAlgorithms replaces an algorithm", () =>
  pipe(
    FIXED,
    map((checksum) => ({
      headers: { "x-amz-checksum-crc32": checksum },
      options: { checksumAlgorithms: { CRC32: Fixed } },
    })),
    forEach((context) =>
      pipe(
        [sdk, own],
        map(pipe(withLibrary(context), read)),
        ([expected, actual]) => assert.equal(actual, expected),
      ),
    ),
  ));
