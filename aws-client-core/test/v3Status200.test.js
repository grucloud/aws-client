import "../../test/fakeAwsEnv.js";
import assert from "node:assert/strict";
import { Readable } from "node:stream";
import { describe, test } from "node:test";
import {
  all,
  assign,
  forEach,
  get,
  isEmpty,
  map,
  pipe,
  switchCase,
  tryCatch,
} from "riocuru";
import * as sdk from "@aws-sdk/client-s3";
import * as own from "@grucloud/aws-client-s3/v3";
import { config } from "../../test/mock.js";

// S3 answers with the status 200, then fails: the error is in the body, or the body is empty.

const OBJECT = { Bucket: "b", Key: "k" };

const COPY = { ...OBJECT, CopySource: "b/a" };

const PART = { ...COPY, UploadId: "u", PartNumber: 1 };

const INPUTS = {
  CopyObject: COPY,
  UploadPartCopy: PART,
  CompleteMultipartUpload: { ...OBJECT, UploadId: "u" },
  DeleteObjects: { Bucket: "b", Delete: { Objects: [{ Key: "a" }] } },
  GetBucketLocation: { Bucket: "b" },
  ListObjectsV2: { Bucket: "b" },
  PutObject: { ...OBJECT, Body: "a" },
  DeleteObject: OBJECT,
  RenameObject: { ...OBJECT, RenameSource: "a" },
  // The body is the one of the object, or the policy.
  GetObject: OBJECT,
  GetBucketPolicy: { Bucket: "b" },
};

const errorBody = (code) =>
  `<?xml version="1.0" encoding="UTF-8"?>\n<Error><Code>${code}</Code><Message>m</Message></Error>`;

const BODIES = [
  "",
  errorBody("InternalError"),
  errorBody("SlowDown"),
  errorBody("AccessDenied"),
  "\n\n" + "<Error><Code>InternalError</Code><Message>m</Message></Error>",
];

const describeError = ({ name, message, $metadata, $response }) => ({
  name,
  message,
  status: $metadata.httpStatusCode,
  attempts: $metadata.attempts,
  // The AWS SDK gives no $response when the body is empty.
  response: $response?.statusCode ?? 503,
});

const describeOutput = all({
  status: get("$metadata.httpStatusCode"),
  attempts: get("$metadata.attempts"),
});

const chunksOf = switchCase(isEmpty, [], (body) => [Buffer.from(body)]);

const toStream = (body) => Readable.from(chunksOf(body));

const createClient = ({ library, body }) =>
  new library.S3Client({
    ...config,
    maxAttempts: 2,
    requestHandler: {
      handle: () => ({
        response: {
          statusCode: 200,
          headers: {},
          body: toStream(body),
        },
      }),
    },
  });

const run = ({ action, input, body }) =>
  map(
    pipe(
      (library) => ({ library, action, input, body }),
      assign({ client: createClient }),
      tryCatch(
        pipe(
          ({ library, client, action, input }) =>
            client.send(new library[`${action}Command`]({ ...input })),
          describeOutput,
        ),
        describeError,
      ),
    ),
  );

const compare = (context) =>
  pipe([own, sdk], run(context), ([actual, expected]) =>
    assert.deepEqual(actual, expected, context.body),
  );

describe("an error after the status 200 is the one of the AWS SDK", () =>
  pipe(
    INPUTS,
    Object.entries,
    forEach(([action, input]) =>
      test(action, () =>
        pipe(
          BODIES,
          map((body) => ({ action, input, body })),
          forEach(compare),
        ),
      ),
    ),
  ));
