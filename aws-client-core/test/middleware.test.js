/* eslint-disable riocuru/no-multiple-params -- SDK middleware receives next and context. */
import assert from "node:assert/strict";
import { Readable } from "node:stream";
import test from "node:test";
import * as sdk from "@aws-sdk/client-ec2";
import { S3Client, GetObjectCommand } from "@grucloud/aws-client-s3/v3";
import * as ours from "@grucloud/aws-client-ec2/v3";
import {
  DynamoDBDocumentClient,
  GetCommand,
} from "@grucloud/aws-client-dynamodb/document";
import {
  all,
  assign,
  callProp,
  evolve,
  forEach,
  get,
  identity,
  map,
  pipe,
  set,
  tap,
} from "riocuru";
import { config, expect } from "../../test/mock.js";

const xml =
  "<DescribeRegionsResponse><requestId>123</requestId></DescribeRegionsResponse>";

const options = (events) => ({
  ...config,
  requestHandler: {
    handle(request) {
      events.push([
        "send",
        new URLSearchParams(request.body).get("DryRun"),
        request.headers["x-example"],
        request.headers.authorization.includes("x-example"),
      ]);
      return Promise.resolve({
        response: {
          statusCode: 200,
          headers: {},
          body: Readable.from([xml]),
        },
      });
    },
  },
});

const record = (events) => (event) => events.push(event);
const trace = (events, step) => (next, context) =>
  pipe(
    tap(
      pipe(
        ({ request }) => [
          step,
          context.clientName,
          context.commandName,
          Boolean(request?.headers.authorization),
        ],
        record(events),
      ),
    ),
    next,
    tap(
      pipe(
        ({ response, output }) => [step, response.statusCode, Boolean(output)],
        record(events),
      ),
    ),
  );

const changeInput = (next) => pipe(set("input.DryRun", true), next);

const addHeader = (next) =>
  pipe(set(["request", "headers", "x-example"], "hello"), next);

const stages = [
  "initialize",
  "serialize",
  "build",
  "finalizeRequest",
  "deserialize",
];

const exercise = ({ client, command, events }) =>
  pipe(
    stages,
    forEach((step) =>
      client.middlewareStack.add(trace(events, step), { step }),
    ),
    () =>
      client.middlewareStack.add(changeInput, {
        step: "initialize",
        priority: "high",
      }),
    () => command.middlewareStack.add(addHeader, { step: "build" }),
    () => client.send(command),
    () => events,
  );

const observe = pipe(
  assign({ events: () => [] }),
  all({
    client: ({ EC2Client, events }) => new EC2Client(options(events)),
    command: ({ DescribeRegionsCommand }) => new DescribeRegionsCommand({}),
    events: get("events"),
  }),
  exercise,
);

test("EC2 matches the SDK stage order, context, signed header and modified input", () =>
  pipe([ours, sdk], map(observe), ([actual, expected]) =>
    assert.deepEqual(actual, expected),
  ));

const plugin = { applyToStack: callProp("add", identity, { name: "test" }) };

test("EC2 registers plugins, replaces a named middleware and removes by name or reference", () =>
  pipe(
    config,
    (options) => new ours.EC2Client(options),
    get("middlewareStack"),
    tap(callProp("use", plugin)),
    tap((stack) =>
      assert.throws(() => stack.add(identity, { name: "test" }), /Duplicate/),
    ),
    tap(callProp("add", changeInput, { name: "test", override: true })),
    tap(pipe(callProp("remove", identity), expect(false))),
    tap(pipe(callProp("remove", changeInput), expect(true))),
    tap(callProp("add", identity, { name: "client" })),
    tap(pipe(callProp("remove", "client"), expect(true))),
    tap((stack) =>
      assert.throws(
        () => stack.add(identity, { step: "bogus" }),
        /Unknown middleware step/,
      ),
    ),
    (stack) =>
      assert.throws(
        () => stack.add(identity, { priority: "bogus" }),
        /Unknown middleware priority/,
      ),
  ));

const cached = () => () => Promise.resolve({ output: { Regions: [] } });

test("EC2 command middleware can return an output without sending", () =>
  pipe(
    config,
    all({
      client: (options) => new ours.EC2Client(options),
      command: () => new ours.DescribeRegionsCommand(),
    }),
    tap(pipe(get("command.middlewareStack"), callProp("add", cached))),
    ({ client, command }) => client.send(command),
    expect({ Regions: [] }),
  ));

const local = () =>
  new ours.EC2Client({ ...config, fetch: () => new Response(xml) });

const withId = (next) =>
  pipe(
    tap(pipe(get("input.RegionNames"), Array.isArray, assert.ok)),
    next,
    set("output.id", get("response.headers.x-id")),
  );

const echo = (url, request) =>
  new Response(xml, {
    headers: { "x-id": new URLSearchParams(request.body).get("RegionName.1") },
  });

const send = (client) => (command) => client.send(command);

const sendRegion = (client) =>
  pipe(
    (name) => new ours.DescribeRegionsCommand({ RegionNames: [name] }),
    send(client),
    get("id"),
  );

test("EC2 keeps concurrent middleware responses separate", () =>
  pipe(
    config,
    (options) => new ours.EC2Client({ ...options, fetch: echo }),
    tap((client) => client.middlewareStack.add(withId)),
    (client) => pipe(["eu-west-1", "us-east-1"], map(sendRegion(client))),
    expect(["eu-west-1", "us-east-1"]),
  ));

test("EC2 without middleware uses the regular send path", () =>
  pipe(
    {},
    (input) => new ours.DescribeRegionsCommand(input),
    send(local()),
    get("$metadata.requestId"),
    expect("123"),
  ));

test("DynamoDB document commands run both stacks on the translated request", () =>
  pipe(
    config,
    all({
      client: pipe(
        assign({
          fetch: () => () => new Response('{"Item":{"id":{"S":"abc"}}}'),
        }),
        DynamoDBDocumentClient.from.bind(DynamoDBDocumentClient),
      ),
      command: () => new GetCommand({ TableName: "items", Key: { id: "abc" } }),
    }),
    tap(({ client }) =>
      client.middlewareStack.add(addHeader, { step: "build" }),
    ),
    tap(({ command }) =>
      command.middlewareStack.add(
        (next) =>
          pipe(
            tap(
              pipe(get(["request", "headers", "x-example"]), expect("hello")),
            ),
            next,
            set("output.Item.id.S", "updated"),
          ),
        { step: "build" },
      ),
    ),
    ({ client, command }) => client.send(command),
    get("Item.id"),
    expect("updated"),
  ));

test("S3 middleware preserves streaming GetObject responses", () =>
  pipe(
    config,
    all({
      client: (options) =>
        new S3Client({ ...options, fetch: () => new Response("contents") }),
      command: () =>
        new GetObjectCommand({ Bucket: "example-bucket", Key: "object" }),
    }),
    tap(({ client }) =>
      client.middlewareStack.add(identity, { step: "deserialize" }),
    ),
    ({ client, command }) => client.send(command),
    get("Body"),
    callProp("transformToString"),
    expect("contents"),
  ));

const changeRequest = (fields) => (next) =>
  pipe(evolve({ request: (request) => ({ ...request, ...fields }) }), next);

const noFetch = () => assert.fail("The request must not be sent");

const sendDescribe = (client) =>
  pipe({}, (input) => new ours.DescribeRegionsCommand(input), send(client));

const sendChanged = ({ fields, step = "build", fetch = noFetch }) =>
  pipe(
    { ...config, endpoint: "http://localhost:4566/base", fetch },
    (options) => new ours.EC2Client(options),
    tap((client) =>
      client.middlewareStack.add(changeRequest(fields), { step }),
    ),
    sendDescribe,
  );

const urlChanges = [
  [{ hostname: "proxy.example" }, "hostname"],
  [{ protocol: "https:", path: "/other" }, "protocol, path"],
  [{ port: 8080 }, "port"],
  [{ query: { a: "1" } }, "query"],
];

test("a middleware which changes the URL is an error, before any request", () =>
  pipe(
    ["build", "finalizeRequest", "deserialize"],
    forEach((step) =>
      pipe(
        urlChanges,
        forEach(([fields, names]) =>
          assert.rejects(() => sendChanged({ fields, step }), {
            message: `A middleware cannot change the URL of a request: ${names}. Use the endpoint or the requestHandler of the client.`,
          }),
        ),
      ),
    ),
  ));

test("a middleware may give a new request with the same URL, or without it", () =>
  pipe(
    [
      { hostname: "localhost", port: 4566, path: "/base/", query: {} },
      { protocol: undefined, hostname: undefined, path: undefined },
    ],
    forEach((fields) =>
      pipe(
        { fields, fetch: () => new Response(xml) },
        sendChanged,
        get("$metadata.requestId"),
        expect("123"),
      ),
    ),
  ));
