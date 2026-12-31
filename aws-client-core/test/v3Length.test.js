import "../../test/fakeAwsEnv.js";
import assert from "node:assert/strict";
import { Readable } from "node:stream";
import { test } from "node:test";
import { assign, forEach, get, map, noop, pipe, tap, tryCatch } from "riocuru";
import * as ours from "@grucloud/aws-client-s3/v3";
import { addTo, createHandler } from "../../test/answer.js";
import { config, expect, withLibrary } from "../../test/mock.js";

// A requestHandler gets the header content-length, as with the AWS SDK.

const put = (input) => ({
  id: "s3",
  name: "S3",
  action: "PutObject",
  input: () => ({ Bucket: "bucket", Key: "key", ...input() }),
});

const REQUESTS = [
  put(() => ({ Body: "abc" })),
  put(() => ({ Body: "é" })),
  put(() => ({ Body: new Uint8Array(5) })),
  put(() => ({ Body: new Uint8Array(0) })),
  put(() => ({ Body: "abc", ContentLength: 3 })),
  // Even a wrong one
  put(() => ({ Body: "abc", ContentLength: 7 })),
  put(() => ({})),
  put(() => ({ ContentLength: 0 })),
  put(() => ({ Body: Readable.from(["abc"]), ContentLength: 3 })),
  {
    id: "s3",
    name: "S3",
    action: "GetObject",
    input: () => ({ Bucket: "bucket", Key: "key" }),
  },
  { id: "lambda", name: "Lambda", action: "ListFunctions" },
  {
    id: "lambda",
    name: "Lambda",
    action: "Invoke",
    input: () => ({ FunctionName: "f", Payload: "{}" }),
  },
  { id: "dynamodb", name: "DynamoDB", action: "ListTables" },
  { id: "sns", name: "SNS", action: "ListTopics" },
];

const send = ({ library, name, action, input = () => ({}), requests }) =>
  new library[`${name}Client`]({
    ...config,
    requestHandler: createHandler({ requests }),
  }).send(new library[`${action}Command`](input()));

const observe = pipe(
  assign({ requests: () => [] }),
  // The empty answer is an error for some operations.
  tap(tryCatch(send, noop)),
  get(["requests", "0", "headers", "content-length"]),
);

const load = ({ id }) =>
  Promise.all([
    import(`@grucloud/aws-client-${id}/v3`),
    import(`@aws-sdk/client-${id}`),
  ]);

const compare = (context) =>
  pipe(
    context,
    load,
    map(pipe(withLibrary(context), observe)),
    ([actual, expected]) =>
      assert.equal(actual, expected, JSON.stringify(context)),
  );

test("a requestHandler gets the length of the AWS SDK", () =>
  pipe(REQUESTS, forEach(compare)));

test("fetch computes the length itself", () =>
  pipe(
    [],
    tap((headers) =>
      new ours.S3Client({
        ...config,
        fetch: pipe(
          (...args) => args,
          get(["1", "headers", "content-length"]),
          addTo(headers),
          () => new Response(),
        ),
      }).send(
        new ours.PutObjectCommand({
          Bucket: "bucket",
          Key: "key",
          Body: "abc",
          ContentLength: 7,
        }),
      ),
    ),
    expect([undefined]),
  ));
