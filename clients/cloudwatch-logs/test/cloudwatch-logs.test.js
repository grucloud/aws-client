import "../../../test/fakeAwsEnv.js";
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  all,
  assign,
  callProp,
  first,
  forEach,
  get,
  noop,
  objOf,
  pick,
  pipe,
  reduce,
  tap,
  tryCatch,
  when,
} from "riocuru";
import * as sdk from "@aws-sdk/client-cloudwatch-logs";
import {
  cloudwatchLogs,
  StartLiveTail,
} from "@grucloud/aws-client-cloudwatch-logs";
import * as v3 from "@grucloud/aws-client-cloudwatch-logs/v3";
import { compareClients } from "../../../test/compareClients.js";
import { event, message, readEvents } from "../../../test/events.js";
import { config, expect } from "../../../test/mock.js";

// The streams of CloudWatch Logs, with the same bytes for the AWS SDK and for ours

const input = { logGroupIdentifiers: ["group"] };

const update = event({
  name: "sessionUpdate",
  body: '{"sessionResults":[{"message":"é","timestamp":1}]}',
});

const exception = ({ name, body }) =>
  message({
    headers: { ":message-type": "exception", ":exception-type": name },
    body,
  });

const timeout = exception({
  name: "SessionTimeoutException",
  body: '{"message":"three hours"}',
});

const append = (...[events, event]) =>
  pipe(events, tap(callProp("push", event)));

// The AWS SDK adds a line about its hidden field $response.
const errorOf = all({
  name: get("name"),
  type: get("constructor.name"),
  message: pipe(get("message"), callProp("split", "\n"), first),
  $fault: get("$fault"),
  detail: get("detail"),
});

// The events before an error are kept.
const readStream = pipe(
  (stream) => ({ stream, events: [] }),
  assign({
    error: tryCatch(
      ({ stream, events }) => pipe(stream, reduce(append, events), noop),
      errorOf,
    ),
  }),
  pick(["events", "error"]),
);

// The first event is read with the answer: its error is the one of the command.
const describeResult = ({ responseStream, message = "", ...result }) =>
  pipe(responseStream, when(Boolean, readStream), (stream) => ({
    ...result,
    message: message.split("\n")[0],
    stream,
  }));

const compareWithSdk = compareClients({
  v3,
  sdk,
  name: "CloudWatchLogsClient",
  describeRequest: pick(["hostname", "port", "path"]),
  describeResult,
});

const compare = pipe(
  ({ chunks, options }) => ({
    action: "StartLiveTail",
    input,
    options,
    answer: { body: Buffer.concat(chunks) },
  }),
  compareWithSdk,
);

const STREAMS = {
  events: [update, update],
  "no event": [],
  "an exception of the model": [update, timeout],
  "an exception without body": [
    update,
    exception({ name: "SessionTimeoutException" }),
  ],
  "an exception without message": [
    update,
    exception({ name: "SessionTimeoutException", body: '{"detail":"x"}' }),
  ],
  "an exception which is not in the model": [
    update,
    exception({ name: "OtherException", body: '{"message":"reason"}' }),
  ],
  "a first exception": [timeout],
  "an initial response": [
    event({ name: "initial-response", body: "{}" }),
    update,
  ],
};

describe("CloudWatch Logs reads as the AWS SDK does", () =>
  pipe(
    STREAMS,
    Object.entries,
    forEach(([name, chunks]) => test(name, () => compare({ chunks }))),
  ));

test("the exception of a stream is an instance of its class", () =>
  pipe(
    STREAMS,
    get(["an exception of the model"]),
    objOf("chunks"),
    compare,
    get("result.stream.error"),
    expect({
      name: "SessionTimeoutException",
      type: "SessionTimeoutException",
      message: "three hours",
      $fault: "client",
    }),
  ));

// A type contains fields, which have a type
const nested = {
  type: "struct",
  other: 1,
  element: { type: "list", element: { type: "string" } },
  fields: [
    {
      logFieldName: "b",
      other: 2,
      logFieldType: {
        type: "struct",
        fields: [{ logFieldName: "c", logFieldType: { type: "int" } }],
      },
    },
  ],
};

test("CloudWatch Logs reads the types which contain other types, without the unknown fields", () =>
  pipe(
    { logFields: [{ logFieldName: "a", logFieldType: nested }] },
    JSON.stringify,
    (body) => ({
      action: "GetLogFields",
      input: { dataSourceName: "name", dataSourceType: "type" },
      answer: { body },
    }),
    compareWithSdk,
    get("result.logFields.0.logFieldType.fields.0"),
    expect({
      logFieldName: "b",
      logFieldType: {
        type: "struct",
        fields: [{ logFieldName: "c", logFieldType: { type: "int" } }],
      },
    }),
  ));

const HOSTS = [
  [{}, "stream-logs.eu-west-1.amazonaws.com"],
  [{ disableHostPrefix: true }, "logs.eu-west-1.amazonaws.com"],
  [{ useFipsEndpoint: true }, "stream-logs-fips.eu-west-1.amazonaws.com"],
  [
    { endpoint: "https://proxy.example.com:81/aws" },
    "stream-proxy.example.com",
  ],
];

test("CloudWatch Logs has its own host for the streams", () =>
  pipe(
    HOSTS,
    forEach(([options, hostname]) =>
      pipe(
        { chunks: [], options },
        compare,
        get("requests.0.hostname"),
        expect(hostname),
      ),
    ),
  ));

const answer = () => new Response(Buffer.concat([update, timeout]));

test("the client which is not v3 has the same errors", () =>
  assert.rejects(
    pipe(
      { ...config, fetch: answer },
      cloudwatchLogs,
      (client) => client(StartLiveTail, input),
      get("responseStream"),
      readEvents,
    ),
    { name: "SessionTimeoutException", message: "three hours" },
  ));
