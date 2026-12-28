import { setEnv } from "../../../test/fakeAwsEnv.js";
import assert from "node:assert/strict";
import { hash } from "node:crypto";
import { describe, test } from "node:test";
import {
  all,
  assign,
  callProp,
  forEach,
  get,
  keys,
  map,
  objOf,
  omit,
  pipe,
  tap,
} from "riocuru";
import * as sdk from "@aws-sdk/client-sqs";
import { Md5 } from "@smithy/core/checksum";
import * as v3 from "@grucloud/aws-client-sqs/v3";
import { GetQueueUrl, sqs } from "@grucloud/aws-client-sqs";
import { compareClients } from "../../../test/compareClients.js";
import { config, expect } from "../../../test/mock.js";

// What is specific to SQS, compared with the AWS SDK

const md5 = (text) => hash("md5", text);

const scopeOf = pipe(
  get("headers.authorization"),
  callProp("replace", /.*Credential=\w+\/\d+\/([^,]+),.*/, "$1"),
);

const describeRequest = all({
  address: ({ protocol, hostname, port = "", path }) =>
    `${protocol}//${hostname}:${port}${path}`,
  scope: scopeOf,
  mode: get(["headers", "x-amzn-query-mode"]),
});

const compare = compareClients({
  v3,
  sdk,
  name: "SQSClient",
  describeRequest,
});

const receive = { action: "ReceiveMessage", answer: { body: "{}" } };

const QUEUES = {
  "in the region of the client":
    "https://sqs.eu-west-1.amazonaws.com/123456789012/queue",
  "in another region": "https://sqs.us-east-2.amazonaws.com/123456789012/queue",
  "on an emulator": "http://127.0.0.1:4566/000000000000/queue",
  "which is not a URL": "queue",
  "which is empty": "",
};

const OPTIONS = [
  {},
  { useQueueUrlAsEndpoint: false },
  { endpoint: "https://proxy.example.com/aws" },
  { useFipsEndpoint: true },
];

describe("SQS sends the requests as the AWS SDK does, for a queue", () =>
  pipe(
    QUEUES,
    Object.entries,
    forEach(([name, QueueUrl]) =>
      test(name, () =>
        pipe(
          OPTIONS,
          forEach((options) =>
            compare({ ...receive, options, input: { QueueUrl } }),
          ),
        ),
      ),
    ),
  ));

const QueueUrl = QUEUES["in the region of the client"];

test("SQS sends a request to the region of its queue", () =>
  pipe(
    QUEUES,
    get(["in another region"]),
    (QueueUrl) => ({ ...receive, input: { QueueUrl } }),
    compare,
    get("requests.0.address"),
    expect("https://sqs.us-east-2.amazonaws.com:/"),
  ));

const CONFIGURED = { AWS_ENDPOINT_URL_SQS: "https://env.example.com/aws" };

const withoutEnv = () =>
  pipe(
    CONFIGURED,
    keys,
    forEach((name) => Reflect.deleteProperty(process.env, name)),
  );

test("SQS sends a request to its queue, before the endpoint of the environment", (context) =>
  pipe(
    CONFIGURED,
    setEnv,
    tap(() => context.after(withoutEnv)),
    () => [{}, { QueueUrl }],
    map(
      pipe(
        (input) => ({ ...receive, input }),
        compare,
        get("requests.0.address"),
      ),
    ),
    expect([
      "https://env.example.com:/aws/",
      "https://sqs.eu-west-1.amazonaws.com:/",
    ]),
  ));

const received = (messages) => JSON.stringify({ Messages: messages });

const right = { MessageId: "1", Body: "é", MD5OfBody: md5("é") };

const wrong = { MessageId: "2", Body: "changed", MD5OfBody: md5("other") };

const batch = {
  QueueUrl,
  Entries: [
    { Id: "a", MessageBody: "one" },
    { Id: "b", MessageBody: "two" },
    { Id: "c", MessageBody: "" },
    { Id: "d", MessageBody: "failed" },
  ],
};

const sent = (texts) =>
  JSON.stringify({
    Successful: texts.map(([Id, text]) => ({
      Id,
      MessageId: "message-" + Id,
      MD5OfMessageBody: md5(text),
    })),
  });

const MESSAGES = {
  "a message": {
    action: "SendMessage",
    input: { QueueUrl, MessageBody: "é" },
    body: JSON.stringify({ MD5OfMessageBody: md5("é") }),
  },
  "a message without body": {
    action: "SendMessage",
    input: { QueueUrl },
    body: JSON.stringify({ MD5OfMessageBody: md5("") }),
  },
  "a message which is changed": {
    action: "SendMessage",
    input: { QueueUrl, MessageBody: "é" },
    body: JSON.stringify({ MD5OfMessageBody: md5("e") }),
    message: "InvalidChecksumError",
  },
  "a message without MD5": {
    action: "SendMessage",
    input: { QueueUrl, MessageBody: "é" },
    body: "{}",
    message: "InvalidChecksumError",
  },
  "a batch": {
    action: "SendMessageBatch",
    input: batch,
    body: sent([
      ["a", "one"],
      ["b", "two"],
      ["c", ""],
    ]),
  },
  "a batch which is changed": {
    action: "SendMessageBatch",
    input: batch,
    body: sent([
      ["a", "other"],
      ["b", "two"],
      ["c", "other"],
    ]),
    message: "Invalid MD5 checksum on messages: message-a, message-c",
  },
  "a batch without success": {
    action: "SendMessageBatch",
    input: batch,
    body: "{}",
  },
  "the messages of a queue": {
    action: "ReceiveMessage",
    input: { QueueUrl },
    body: received([right]),
  },
  "the messages which are changed": {
    action: "ReceiveMessage",
    input: { QueueUrl },
    body: received([right, wrong, { MessageId: "3" }]),
    message: "Invalid MD5 checksum on messages: 2, 3",
  },
  "an empty queue": {
    action: "ReceiveMessage",
    input: { QueueUrl },
    body: "{}",
  },
};

const checkMessage = ({ message, ...context }) =>
  pipe(context, compare, get("result.message"), expect(message));

const DIGESTS = [{}, { md5: Md5 }];

const withOptions = pipe(
  ({ body, ...context }) =>
    DIGESTS.map((options) => ({ ...context, options, answer: { body } })),
  forEach(checkMessage),
);

const withoutDigest = pipe(
  assign({
    options: () => ({ md5: false }),
    answer: pipe(get("body"), objOf("body")),
  }),
  omit(["message"]),
  checkMessage,
);

describe("SQS verifies the MD5 as the AWS SDK does, for", () =>
  pipe(
    MESSAGES,
    Object.entries,
    forEach(([name, context]) => {
      test(name, () => withOptions(context));

      test(name + ", which is not verified", () => withoutDigest(context));
    }),
  ));

const errorBody = JSON.stringify({
  __type: "com.amazonaws.sqs#QueueDoesNotExist",
  message: "The specified queue does not exist.",
});

const NON_EXISTENT = "AWS.SimpleQueueService.NonExistentQueue";

const failure = ({ body = errorBody, statusCode = 400, ...headers }) => ({
  action: "GetQueueUrl",
  input: { QueueName: "missing" },
  answer: {
    statusCode,
    body,
    headers: { "x-amzn-requestid": "id", ...headers },
  },
});

const FAILURES = {
  "the code of the older protocol": failure({
    "x-amzn-query-error": NON_EXISTENT + ";Sender",
  }),
  "no code of the older protocol": failure({}),
  "a code which is not in the model": failure({
    "x-amzn-query-error": "InvalidParameterValue;Sender",
    body: '{"__type":"com.amazonaws.sqs#Other","Message":"reason","Detail":1}',
  }),
  "a code which is the name of an error": failure({
    "x-amzn-query-error": "OverLimit;Sender",
  }),
  "a code without type": failure({ "x-amzn-query-error": NON_EXISTENT }),
  "a header with the name": failure({
    "x-amzn-errortype": "OverLimit:http://internal",
  }),
  "an error of the server": failure({
    statusCode: 500,
    "x-amzn-query-error": "InternalError;Receiver",
    body: '{"__type":"InternalFailure","message":"reason"}',
  }),
  "no request id": {
    ...failure({}),
    answer: { statusCode: 400, body: errorBody },
  },
};

describe("SQS gives the errors of the AWS SDK, with", () =>
  pipe(
    FAILURES,
    Object.entries,
    forEach(([name, context]) => test(name, () => compare(context))),
  ));

test("SQS has the class of the model, and the code of the older protocol", () =>
  pipe(
    FAILURES,
    get(["the code of the older protocol"]),
    compare,
    get("result"),
    omit(["$fault", "__type"]),
    expect({
      type: "QueueDoesNotExist",
      name: "QueueDoesNotExist",
      message: "The specified queue does not exist.",
      Code: NON_EXISTENT,
      Type: "Sender",
      RequestId: "id",
      Error: {
        Code: NON_EXISTENT,
        Type: "Sender",
        Message: "The specified queue does not exist.",
      },
    }),
  ));

test("the client which is not v3 has the same name of error", () =>
  assert.rejects(
    sqs({
      ...config,
      fetch: () =>
        new Response(errorBody, {
          status: 400,
          headers: { "x-amzn-query-error": NON_EXISTENT + ";Sender" },
        }),
    })(GetQueueUrl, { QueueName: "missing" }),
    { name: "QueueDoesNotExist", Code: NON_EXISTENT, Type: "Sender" },
  ));
