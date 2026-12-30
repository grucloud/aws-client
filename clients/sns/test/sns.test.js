import test from "node:test";
import assert from "node:assert/strict";
import { pipe, tap, applyTo, get, keys, map, callProp, reject } from "riocuru";
import * as bindings from "@grucloud/aws-client-sns";
import * as operations from "../operations.js";
import { SNS, SNSClient, ListTopicsCommand } from "@grucloud/aws-client-sns/v3";
import { byName, toModel } from "../../../test/model.js";

const sns = byName(bindings)(bindings.sns);

const credentials = { accessKeyId: "TEST", secretAccessKey: "secret" };

const temporary = { ...credentials, sessionToken: "token" };

const base = { region: "us-east-1", credentials };

const metadata = { httpStatusCode: 200, requestId: "id" };

const ok = (action) => (content) =>
  new Response(
    "<" +
      action +
      "Response><" +
      action +
      "Result>" +
      content +
      "</" +
      action +
      "Result><ResponseMetadata><RequestId>id</RequestId></ResponseMetadata></" +
      action +
      "Response>",
  );

const reply =
  (content) =>
  (...[, { body }]) =>
    ok(new URLSearchParams(body).get("Action"))(content);

const expect = (expected) => (actual) => assert.deepEqual(actual, expected);

const run = (action) => (content) =>
  sns({ ...base, fetch: reply(content) })(action);

test("all 42 operations accept an AWS Query envelope", () =>
  pipe(
    toModel(operations),
    get("operations"),
    keys,
    tap((list) => assert.equal(list.length, 42)),
    map((action) => pipe("", run(action), expect({ $metadata: metadata }))),
  ));

test("SigV4 matches AWS SignatureV4 including temporary credentials", () =>
  pipe(
    "ListTopics",
    sns({
      ...base,
      credentials: () => Promise.resolve(temporary),
      clock: () => new Date(0),
      fetch: (...[, options]) =>
        pipe(
          options,
          tap(({ headers }) =>
            assert.equal(
              headers.authorization,
              "AWS4-HMAC-SHA256 Credential=TEST/19700101/us-east-1/sns/aws4_request, SignedHeaders=content-type;host;x-amz-date;x-amz-security-token, Signature=d822e2e0c89f08cb1f9f948aaf787b441d1d2d58595b33925d639139b5a36dbf",
            ),
          ),
          () =>
            "<Topics><member><TopicArn>a&amp;b</TopicArn></member></Topics><NextToken><![CDATA[foo]]></NextToken>",
          ok("ListTopics"),
        ),
    }),
    expect({
      Topics: [{ TopicArn: "a&b" }],
      NextToken: "foo",
      $metadata: metadata,
    }),
  ));

const check = ({ action, input, params }) =>
  sns({
    ...base,
    fetch: (...[, { body }]) =>
      pipe(
        body,
        (body) => new URLSearchParams(body),
        Object.fromEntries,
        expect({ Action: action, Version: "2010-03-31", ...params }),
        () => "",
        ok(action),
      ),
  })(action, input);

test("batch messages with binary attributes", () =>
  check({
    action: "PublishBatch",
    params: {
      "PublishBatchRequestEntries.member.1.Message": "hi + 🐱",
      "PublishBatchRequestEntries.member.1.MessageAttributes.entry.1.Name":
        "file",
      "PublishBatchRequestEntries.member.1.MessageAttributes.entry.1.Value.BinaryValue":
        "/w==",
    },
    input: {
      PublishBatchRequestEntries: [
        {
          Message: "hi + 🐱",
          MessageAttributes: { file: { BinaryValue: new Uint8Array([255]) } },
        },
      ],
    },
  }));

test("empty lists and map attributes", () =>
  check({
    action: "CreateTopic",
    input: { Tags: [], Attributes: { a: "b" } },
    params: {
      Tags: "",
      "Attributes.entry.1.key": "a",
      "Attributes.entry.1.value": "b",
    },
  }));

test("decodes boolean", () =>
  pipe(
    "<IsInSandbox>true</IsInSandbox>",
    run("GetSMSSandboxAccountStatus"),
    get("IsInSandbox"),
    expect(true),
  ));

test("decodes timestamps", () =>
  pipe(
    "<PhoneNumbers><member><CreatedAt>2026-01-01T00:00:00Z</CreatedAt></member></PhoneNumbers>",
    run("ListOriginationNumbers"),
    get("PhoneNumbers.0.CreatedAt"),
    expect(new Date("2026-01-01")),
  ));

test("decodes string maps", () =>
  pipe(
    "<Attributes><entry><key>count</key><value>001</value></entry></Attributes>",
    run("GetTopicAttributes"),
    get("Attributes"),
    expect({ count: "001" }),
  ));

test("service errors", () =>
  assert.rejects(
    pipe(
      {
        ...base,
        fetch: () =>
          new Response(
            "<ErrorResponse><Error><Code>Denied</Code><Message>no</Message></Error><RequestId>id</RequestId></ErrorResponse>",
            { status: 403 },
          ),
      },
      sns,
      applyTo("ListTopics"),
    ),
    {
      name: "Denied",
      message: "no",
      $metadata: { httpStatusCode: 403, requestId: "id" },
    },
  ));

test("unexpected envelope", () =>
  assert.rejects(
    sns({ ...base, fetch: () => new Response("<Other>bad</Other>") })(
      "ListTopics",
    ),
    { name: "ServiceError", message: "bad" },
  ));

test("invalid endpoint", () =>
  assert.rejects(
    sns({ ...base, endpoint: "https://example.org/?path" })("ListTopics"),
    /endpoint/,
  ));

test("missing credentials", () =>
  assert.rejects(sns({ region: "us-east-1" })("ListTopics"), /credentials/));

test("unknown operation", () =>
  assert.rejects(sns(base)("constructor"), /Unknown/));

const config = { ...base, fetch: reply("<Topics/>") };

const command = new ListTopicsCommand({});

test("v3 send", () =>
  pipe(
    config,
    (options) => new SNSClient(options),
    tap(callProp("destroy")),
    callProp("send", command),
    get("Topics"),
    expect([]),
  ));

test("v3 aggregated API", () =>
  pipe(
    config,
    (options) => new SNS(options),
    callProp("listTopics", {}),
    get("Topics"),
    expect([]),
  ));

test("SNS Publish preserves message and sequence identifiers as strings", () =>
  pipe(
    "<MessageId>msg-1</MessageId><SequenceNumber>000123</SequenceNumber>",
    run("Publish"),
    expect({
      MessageId: "msg-1",
      SequenceNumber: "000123",
      $metadata: metadata,
    }),
  ));

const fails = ({ body, status, message, name }) =>
  assert.rejects(
    sns({ ...base, fetch: () => new Response(body, { status }) })("ListTopics"),
    {
      name,
      message,
      $metadata: { httpStatusCode: status, requestId: undefined },
    },
  );

test("an empty error response keeps the HTTP status", () =>
  fails({
    body: "",
    status: 503,
    name: "ServiceError",
    message: "HTTP 503",
  }));

test("a plain text error response keeps the HTTP status", () =>
  fails({
    body: "Bad gateway",
    status: 502,
    name: "Error",
    message: /^XML parse error/,
  }));

test("an HTML error response keeps the HTTP status", () =>
  fails({
    body: "<html><body>Service Unavailable<br></body></html>",
    status: 503,
    name: "Error",
    message: /^XML parse error/,
  }));

test("an XML error response without a message shows the HTTP status", () =>
  assert.rejects(
    pipe(
      {
        ...base,
        fetch: () =>
          new Response("<html><body>down</body></html>", { status: 503 }),
      },
      sns,
      applyTo("ListTopics"),
    ),
    { name: "ServiceError", message: "HTTP 503" },
  ));

test("an error without a message does not have the blanks of its XML", () =>
  assert.rejects(
    pipe(
      {
        ...base,
        fetch: () =>
          new Response(
            "<ErrorResponse>\n <Error>\n  <Code>Boom</Code>\n </Error>\n</ErrorResponse>",
            { status: 400 },
          ),
      },
      sns,
      applyTo("ListTopics"),
    ),
    { name: "Boom", message: "HTTP 400" },
  ));

const publish = (BinaryValue) => ({
  Message: "hi",
  MessageAttributes: { file: { DataType: "Binary", BinaryValue } },
});

const published = (input) =>
  check({
    action: "Publish",
    input,
    params: {
      Message: "hi",
      "MessageAttributes.entry.1.Name": "file",
      "MessageAttributes.entry.1.Value.DataType": "Binary",
      "MessageAttributes.entry.1.Value.BinaryValue": "aMOp",
    },
  });

test("a binary value given as text is sent as UTF-8", () =>
  pipe("hé", publish, published));

const { buffer } = Uint8Array.of(104, 195, 169);

test("a binary value given as an ArrayBuffer", () =>
  pipe(buffer, publish, published));

const unsent = {
  ...base,
  fetch: () => reject(new Error("unexpected network request")),
};

const refuses = ({ config = unsent, action, input, message }) =>
  assert.rejects(() => sns(config)(action, input), {
    name: "TypeError",
    message,
  });

test("a binary value of another type is refused", () =>
  refuses({
    action: "Publish",
    input: publish(42),
    message:
      "Expected a string or binary data for MessageAttributes.entry.1.Value.BinaryValue",
  }));

test("a missing region is refused", () =>
  refuses({
    config: { ...unsent, region: undefined },
    action: "ListTopics",
    message: "Missing AWS region",
  }));

test("a null input is refused", () =>
  refuses({
    action: "ListTopics",
    input: null,
    message: "Expected a value for the input",
  }));

test("the missing values of a map are not sent", () =>
  check({
    action: "CreateTopic",
    input: { Attributes: { a: undefined, b: "c" } },
    params: {
      "Attributes.entry.1.key": "b",
      "Attributes.entry.1.value": "c",
    },
  }));

test("a name instead of an operation tells what to do", () =>
  assert.rejects(pipe("ListTopics", bindings.sns(base)), {
    name: "TypeError",
    message:
      "Unknown sns action: ListTopics. Import the operation from @grucloud/aws-client-sns.",
  }));
