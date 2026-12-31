import test from "node:test";
import assert from "node:assert/strict";
import { Readable } from "node:stream";
import { all, assign, get, map, pipe, tryCatch } from "riocuru";
import * as sdkAccount from "@aws-sdk/client-account";
import * as sdkDynamodb from "@aws-sdk/client-dynamodb";
import * as sdkSts from "@aws-sdk/client-sts";
import * as account from "@grucloud/aws-client-account/v3";
import * as dynamodb from "@grucloud/aws-client-dynamodb/v3";
import * as sts from "@grucloud/aws-client-sts/v3";

// The errors that the model marks as temporary are tried again, whatever their status.

const jsonError = (name) => ({
  headers: { "x-amzn-errortype": name },
  body: JSON.stringify({ __type: name, message: "reason" }),
});

const xmlError = (code) => ({
  headers: {},
  body: `<ErrorResponse><Error><Code>${code}</Code><Message>reason</Message></Error></ErrorResponse>`,
});

const CONTACT = {
  modules: [account, sdkAccount],
  client: "AccountClient",
  command: "GetContactInformationCommand",
  input: {},
};

const CASES = [
  {
    ...CONTACT,
    answer: jsonError("TooManyRequestsException"),
    expected: { attempts: 3, $retryable: { throttling: true } },
  },
  {
    ...CONTACT,
    answer: jsonError("InternalServerException"),
    expected: { attempts: 3, $retryable: {} },
  },
  {
    ...CONTACT,
    answer: jsonError("ValidationException"),
    expected: { attempts: 1, $retryable: undefined },
  },
  {
    modules: [dynamodb, sdkDynamodb],
    client: "DynamoDBClient",
    command: "DeleteItemCommand",
    input: { TableName: "table", Key: { id: { S: "1" } } },
    answer: jsonError("ReplicatedWriteConflictException"),
    expected: { attempts: 4, $retryable: {} },
  },
  {
    modules: [sts, sdkSts],
    client: "STSClient",
    command: "AssumeRoleWithWebIdentityCommand",
    input: {
      RoleArn: "arn:aws:iam::123456789012:role/dev",
      RoleSessionName: "tests",
      WebIdentityToken: "token",
    },
    answer: xmlError("IDPCommunicationError"),
    expected: { attempts: 3, $retryable: {} },
  },
];

const handlerOf = ({ headers, body }) => ({
  handle: () => ({
    response: {
      statusCode: 400,
      headers: { ...headers, "retry-after": "0" },
      body: Readable.from([Buffer.from(body)]),
    },
  }),
});

const createClient = ({ module, client, answer }) =>
  new module[client]({
    region: "us-east-1",
    credentials: { accessKeyId: "a", secretAccessKey: "s" },
    requestHandler: handlerOf(answer),
  });

const errorOf = (options) => (module) =>
  pipe(
    { ...options, module },
    assign({ sender: createClient }),
    tryCatch(
      ({ sender, command, input }) => sender.send(new module[command](input)),
      all({
        attempts: get("$metadata.attempts"),
        $retryable: get("$retryable"),
      }),
    ),
  );

const compare = ({ modules, expected, ...options }) =>
  pipe(modules, map(errorOf(options)), (results) =>
    assert.deepEqual(results, [expected, expected]),
  );

CASES.forEach((options) =>
  test(`as many attempts as the AWS SDK: ${options.answer.body}`, () =>
    compare(options)),
);
