import "../../test/fakeAwsEnv.js";
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { assign, forEach, map, pipe } from "riocuru";
import * as sdkDynamodb from "@aws-sdk/client-dynamodb";
import * as sdkS3 from "@aws-sdk/client-s3";
import * as sdkSns from "@aws-sdk/client-sns";
import * as dynamodb from "@grucloud/aws-client-dynamodb/v3";
import * as s3 from "@grucloud/aws-client-s3/v3";
import * as sns from "@grucloud/aws-client-sns/v3";
import { config, expect } from "../../test/mock.js";

const keepInput = ({ inputs, input, options }) => {
  inputs.push({ ...input, ...options });
};

// A client which keeps the inputs, and gives the pages in order
const createClient = ({ Client, pages, inputs }) =>
  Object.defineProperty(new Client(config), "send", {
    // eslint-disable-next-line riocuru/no-multiple-params -- The API of the AWS SDK.
    value: ({ input }, options) =>
      pipe(
        { inputs, input, options },
        keepInput,
        () => pages[inputs.length - 1],
      ),
  });

// => { inputs, outputs }
const paginateWith =
  ({ client, paginator, pages, options, input = {}, sendOptions }) =>
  (library) =>
    pipe(
      { pages, inputs: [] },
      assign({ Client: () => library[client] }),
      assign({ client: createClient }),
      assign({
        outputs: pipe(
          ({ client }) =>
            library[paginator](
              { client, ...options },
              { ...input },
              sendOptions,
            ),
          Array.fromAsync,
        ),
      }),
    );

const withoutUndefined = map(pipe(JSON.stringify, JSON.parse));

const isSame = ({ libraries, inputs, pages, ...context }) =>
  pipe(
    libraries,
    map(paginateWith({ pages, ...context })),
    forEach(({ inputs: sent, outputs }) => {
      assert.deepEqual(withoutUndefined(sent), inputs);
      assert.deepEqual(outputs, pages.slice(0, outputs.length));
      assert.equal(outputs.length, inputs.length);
    }),
  );

const SNS = {
  libraries: [sns, sdkSns],
  client: "SNSClient",
  paginator: "paginateListTopics",
};

const CASES = {
  "until there is no token": {
    ...SNS,
    pages: [{ Topics: [], NextToken: "a" }, { NextToken: "b" }, {}],
    inputs: [{}, { NextToken: "a" }, { NextToken: "b" }],
  },
  "from a token": {
    ...SNS,
    options: { startingToken: "x" },
    pages: [{ NextToken: "" }],
    inputs: [{ NextToken: "x" }],
  },
  "until the token is the same": {
    ...SNS,
    options: { stopOnSameToken: true },
    pages: [{ NextToken: "a" }, { NextToken: "a" }],
    inputs: [{}, { NextToken: "a" }],
  },
  "with a size and other names": {
    libraries: [s3, sdkS3],
    client: "S3Client",
    paginator: "paginateListObjectsV2",
    options: { pageSize: 2 },
    input: { Bucket: "b" },
    pages: [{ NextContinuationToken: "a" }, {}],
    inputs: [
      { Bucket: "b", MaxKeys: 2 },
      { Bucket: "b", MaxKeys: 2, ContinuationToken: "a" },
    ],
  },
  "with a token which is an object, and the size of the input": {
    libraries: [dynamodb, sdkDynamodb],
    client: "DynamoDBClient",
    paginator: "paginateScan",
    options: { pageSize: 2 },
    input: { TableName: "t", Limit: 5 },
    pages: [{ LastEvaluatedKey: { id: { S: "1" } } }, {}],
    inputs: [
      { TableName: "t", Limit: 5 },
      { TableName: "t", Limit: 5, ExclusiveStartKey: { id: { S: "1" } } },
    ],
  },
  "with the options of the client": {
    ...SNS,
    sendOptions: { requestTimeout: 5 },
    pages: [{}],
    inputs: [{ requestTimeout: 5 }],
  },
  "with a change of the command": {
    ...SNS,
    options: {
      withCommand: (command) => {
        command.input.Changed = true;
      },
    },
    pages: [{}],
    inputs: [{ Changed: true }],
  },
};

describe("the pages are read", () => {
  pipe(
    CASES,
    Object.entries,
    forEach(([name, context]) => test(name, () => isSame(context))),
  );
});

test("a paginator needs the client of its service", () =>
  assert.rejects(
    Array.fromAsync(
      sns.paginateListTopics({ client: new s3.S3Client(config) }),
    ),
    { message: "Invalid client, expected instance of SNSClient" },
  ));
