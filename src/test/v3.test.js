import { directory, setEnv } from "../../test/fakeAwsEnv.js";
import assert from "node:assert/strict";
import http from "node:http";
import { once } from "node:events";
import { join } from "node:path";
import { Readable } from "node:stream";
import { text } from "node:stream/consumers";
import { beforeEach, describe, mock, test } from "node:test";
import {
  all,
  and,
  append,
  applyTo,
  assign,
  callProp,
  defaultsDeep,
  eq,
  first,
  forEach,
  get,
  identity,
  map,
  objOf,
  pick,
  pipe,
  pluck,
  reject,
  set,
  size,
  switchCase,
  tap,
  tryCatch,
} from "riocuru";
import {
  SNS,
  SNSClient,
  SNSServiceException,
  ListTopicsCommand,
  NotFoundException,
} from "@grucloud/aws-client-sns/v3";
import { EC2 } from "@grucloud/aws-client-ec2/v3";
import { S3 } from "@grucloud/aws-client-s3/v3";
import { sns } from "@grucloud/aws-client-sns";
import { createService } from "@grucloud/aws-client-core/v3";
import { NodeHttpHandler } from "@grucloud/node-http-handler";
import { config, expect } from "../../test/mock.js";

const NO_SETTINGS = [
  "AWS_REGION",
  "AWS_MAX_ATTEMPTS",
  "AWS_ENDPOINT_URL",
  "AWS_ENDPOINT_URL_SNS",
  "AWS_IGNORE_CONFIGURED_ENDPOINT_URLS",
];

const clearSettings = () =>
  pipe(
    NO_SETTINGS,
    forEach((name) => delete process.env[name]),
  );

const noFiles = process.env.AWS_CONFIG_FILE;

beforeEach(() => pipe({ AWS_CONFIG_FILE: noFiles }, setEnv, clearSettings));

// No time between the attempts
mock.method(Math, "random", () => 0);

const TOPICS =
  "<ListTopicsResponse><ListTopicsResult><NextToken>next</NextToken></ListTopicsResult></ListTopicsResponse>";

const ok = () => new Response(TOPICS);

const failed = (code, status) => () =>
  new Response(
    `<ErrorResponse><Error><Type>Sender</Type><Code>${code}</Code><Message>reason</Message></Error></ErrorResponse>`,
    { status },
  );

const serverError = failed("InternalError", 500);

const denied = failed("Denied", 403);

const notFound = failed("NotFound", 404);

const withCode = (code) => Object.assign(new Error("closed"), { code });

const networkError = (code) => () =>
  reject(new TypeError("fetch failed", { cause: withCode(code) }));

// One answer for each request, the last one for all the next ones
const takeAnswer = switchCase(eq(size, 1), first, callProp("shift"));

const inTurn = (answers) => () => pipe(answers, takeAnswer, applyTo());

const toRequest = ({ arguments: [url, request] }) => ({ ...request, url });

// Calls a method of a client => { client, output or error, requests }
const call = pipe(
  ({ Service = SNS, options = config, answers = [ok], ...call }) => ({
    method: "listTopics",
    ...call,
    Service,
    options,
    fetch: mock.fn(inTurn(answers)),
  }),
  assign({
    client: ({ Service, options, fetch }) => new Service({ ...options, fetch }),
  }),
  assign({
    result: tryCatch(
      pipe(
        ({ client, method, input, signal }) =>
          client[method](input, { abortSignal: signal }),
        objOf("output"),
      ),
      objOf("error"),
    ),
  }),
  ({ client, result, fetch }) => ({
    ...result,
    client,
    requests: fetch.mock.calls.map(toRequest),
  }),
);

const hostOf = pipe(call, get("requests.0.url.host"));

const attemptsOf = pipe(
  get("$metadata"),
  pick(["attempts", "totalRetryDelay"]),
);

const errorOf = pipe(
  call,
  get("error"),
  all({
    name: get("name"),
    message: get("message"),
    fault: get("$fault"),
    attempts: get("$metadata.attempts"),
  }),
);

const tokenOf = ({ body }) => new URLSearchParams(body).get("ClientToken");

const runInstances = pipe(
  assign({ Service: () => EC2, method: () => "runInstances" }),
  call,
  get("requests"),
  map(tokenOf),
);

const started = () => new Response("<RunInstancesResponse/>");

describe("the v3 clients try again", () => {
  test("after an error of the server, of the quota or of the network", () =>
    pipe(
      [
        [failed, "InternalError", 500],
        [failed, "Throttled", 400],
        [failed, "Other", 429],
        [networkError, "ECONNRESET"],
        [networkError, "UND_ERR_SOCKET"],
        [networkError, "UND_ERR_CONNECT_TIMEOUT"],
      ],
      map(([create, ...options]) => create(...options)),
      map((answer) => call({ answers: [answer, ok] })),
      forEach(
        pipe(
          get("output"),
          attemptsOf,
          expect({ attempts: 2, totalRetryDelay: 0 }),
        ),
      ),
    ));

  test("three times, then reject with the last error", () =>
    pipe(
      { answers: [serverError] },
      errorOf,
      expect({
        name: "InternalErrorException",
        message: "reason",
        fault: "server",
        attempts: 3,
      }),
    ));

  test("not after another error", () =>
    pipe(
      { answers: [denied, ok] },
      errorOf,
      expect({
        name: "Denied",
        message: "reason",
        fault: "client",
        attempts: 1,
      }),
    ));

  test("not with maxAttempts: 1", () =>
    pipe(
      {
        answers: [serverError, ok],
        options: { ...config, maxAttempts: () => 1 },
      },
      errorOf,
      get("attempts"),
      expect(1),
    ));

  test("not after abort", () =>
    pipe(
      {},
      () => new AbortController(),
      (controller) => ({
        signal: controller.signal,
        answers: [
          pipe(() => controller.abort(), networkError("ECONNRESET")),
          ok,
        ],
      }),
      errorOf,
      get("attempts"),
      expect(1),
    ));

  test("with the same idempotency token", () =>
    pipe(
      { input: { MinCount: 1, MaxCount: 1 }, answers: [serverError, started] },
      runInstances,
      ([first, second]) => {
        assert.match(first, /^[\da-f-]{36}$/);
        assert.equal(second, first);
      },
    ));

  test("with the idempotency token of the input", () =>
    pipe(
      { input: { ClientToken: "mine" }, answers: [started] },
      runInstances,
      expect(["mine"]),
    ));
});

const withoutCode = () => new Response("<Other/>", { status: 400 });

const isInstanceOf = (type) => (value) => value instanceof type;

describe("the errors of the v3 clients", () => {
  test("are instances of the classes of the service", () =>
    pipe(
      { answers: [notFound] },
      call,
      get("error"),
      all({
        isException: and(
          isInstanceOf(NotFoundException),
          isInstanceOf(SNSServiceException),
        ),
        fields: pick(["Code", "Type"]),
      }),
      expect({
        isException: true,
        fields: { Code: "NotFound", Type: "Sender" },
      }),
    ));

  test("have the name Unknown without code", () =>
    pipe(
      { answers: [withoutCode] },
      errorOf,
      pick(["name", "message"]),
      expect({ name: "Unknown", message: "HTTP 400" }),
    ));

  test("stay as they are when they do not come from the service", () =>
    pipe(
      { answers: [() => reject(new TypeError("wrong"))] },
      errorOf,
      pick(["name", "message"]),
      expect({ name: "TypeError", message: "wrong" }),
    ));
});

const hostWith = (settings) => (options) =>
  pipe(settings, setEnv, () => ({ options }), hostOf);

const ENVIRONMENT = { AWS_ENDPOINT_URL: "https://env.example.com" };

const FILES = { AWS_CONFIG_FILE: join(directory, "fixtures", "v3-config") };

const readConfig = pipe(
  get("client.config"),
  all({
    region: callProp("region"),
    maxAttempts: callProp("maxAttempts"),
    credentials: callProp("credentials"),
  }),
);

describe("the configuration of the v3 clients", () => {
  test("comes from the environment", () =>
    pipe(
      { AWS_REGION: "eu-west-2", AWS_MAX_ATTEMPTS: "5" },
      setEnv,
      () => ({ options: {} }),
      call,
      readConfig,
      expect({
        region: "eu-west-2",
        maxAttempts: 5,
        credentials: {
          accessKeyId: "ENVIRONMENT",
          secretAccessKey: "secret",
          sessionToken: "session",
        },
      }),
    ));

  test("comes from the files", () =>
    pipe(
      FILES,
      setEnv,
      () => ({ options: { credentials: config.credentials } }),
      call,
      all({ config: readConfig, host: get("requests.0.url.host") }),
      expect({
        config: { ...config, region: "eu-west-3", maxAttempts: 2 },
        host: "files.example.com",
      }),
    ));

  test("has an endpoint for all the services, or for one", () =>
    pipe(
      [ENVIRONMENT, { AWS_ENDPOINT_URL_SNS: "https://sns.example.com" }],
      map.series((settings) => hostWith(settings)(config)),
      expect(["env.example.com", "sns.example.com"]),
    ));

  test("has an endpoint for one service in the files", () =>
    pipe(
      { ...config, profile: "services" },
      hostWith(FILES),
      expect("sns.example.com"),
    ));

  test("ignores the endpoint of the environment on demand", () =>
    pipe(
      config,
      hostWith({ ...ENVIRONMENT, AWS_IGNORE_CONFIGURED_ENDPOINT_URLS: "true" }),
      expect("sns.eu-west-1.amazonaws.com"),
    ));

  test("accepts the endpoints of the AWS SDK", () =>
    pipe(
      [
        identity,
        (url) => new URL(url),
        (url) => ({ url: new URL(url) }),
        () => ({ hostname: "a.example.com" }),
        (url) => () => Promise.resolve(url),
      ],
      map(applyTo("https://a.example.com")),
      map((endpoint) => ({ options: { ...config, endpoint } })),
      map(hostOf),
      forEach(expect("a.example.com")),
    ));

  test("is read again after an error", () =>
    pipe(
      { options: {} },
      call,
      tap(pipe(get("error.message"), expect("Region is missing"))),
      tap(() => (process.env.AWS_REGION = "eu-west-1")),
      get("client"),
      callProp("listTopics"),
      get("NextToken"),
      expect("next"),
    ));
});

// The error of a client which cannot load its defaults
const loadError = (code) =>
  pipe(
    {
      serviceId: "SNS",
      factory: sns,
      exceptions: {},
      loadDefaults: () => pipe(code, withCode, reject),
    },
    createService,
    all({
      client: ({ Client }) => new Client(),
      command: () => new ListTopicsCommand(),
    }),
    tryCatch(({ client, command }) => client.send(command), get("message")),
  );

test("the v3 clients tell which package is missing", () =>
  pipe(
    ["ERR_MODULE_NOT_FOUND", "OTHER"],
    map(loadError),
    expect([
      "The v3 clients need the package @grucloud/credential-providers",
      "closed",
    ]),
  ));

const end = (response) => (body) => response.end(body);

// Answers the host and the size of the request
const echo = (...[request, response]) =>
  pipe(
    text(request),
    size,
    (length) => TOPICS.replace("next", request.headers.host + " " + length),
    end(response),
  );

const startServer = pipe(
  (context) => ({ context, server: http.createServer(echo) }),
  tap(({ context, server }) => context.after(() => server.close())),
  tap(({ server }) => once(server.listen(0, "127.0.0.1"), "listening")),
  ({ server }) => "127.0.0.1:" + server.address().port,
);

const listWithHandler = pipe(
  (host) => ({
    ...config,
    requestHandler: new NodeHttpHandler(),
    endpoint: "http://" + host,
  }),
  (options) => new SNS(options),
  tryCatch(callProp("listTopics"), reject, callProp("destroy")),
  get("NextToken"),
);

test(
  "the v3 clients use the requestHandler of the AWS SDK",
  pipe(
    startServer,
    all([listWithHandler, append(" 36")]),
    ([actual, expected]) => assert.equal(actual, expected),
  ),
);

test("the v3 clients read an answer without body from a requestHandler", () =>
  pipe(
    [204, 200],
    map((statusCode) => ({
      ...config,
      requestHandler: { handle: () => ({ response: { statusCode } }) },
    })),
    map((options) => new S3(options)),
    map(callProp("deleteObject", { Bucket: "b", Key: "k" })),
    pluck("$metadata.httpStatusCode"),
    expect([204, 200]),
  ));

test("the options of the requestHandler of S3 are the ones of its NodeHttpHandler", () =>
  pipe(
    { requestHandler: { httpAgent: { maxSockets: 7 } } },
    (options) => new S3({ ...config, ...options }),
    tap(callProp("destroy")),
    get("config.requestHandler.config.httpAgent.maxSockets"),
    expect(7),
  ));

test("a v3 client without requestHandler can be destroyed", () =>
  new SNSClient(config).destroy());

const empty = () => new Response();

const callS3 = pipe(
  defaultsDeep({ answers: [empty], input: { Bucket: "b" } }),
  assign({ Service: () => S3 }),
  call,
);

const sentText = pipe(get("requests.0.body"), (body) =>
  Buffer.from(body ?? "").toString(),
);

const locationOf = pipe(
  set("method", "createBucket"),
  callS3,
  sentText,
  callProp("match", /<LocationConstraint>(.*)<\/LocationConstraint>/),
  get("1"),
);

const expiresOf = (expires) =>
  pipe(
    {
      method: "headObject",
      input: { Key: "k" },
      answers: [() => new Response("", { headers: { expires } })],
    },
    callS3,
    get("output"),
    pick(["Expires", "ExpiresString"]),
  );

const readObject = (read) =>
  pipe(
    {
      method: "getObject",
      input: { Key: "k" },
      answers: [() => new Response("hello")],
    },
    callS3,
    get("output.Body"),
    read,
  );

describe("S3 v3", () => {
  test("sends a stream, a Blob, bytes or a string", () =>
    pipe(
      // eslint-disable-next-line riocuru/no-eager-computed-pipe -- A function for each type of body.
      [
        (text) => Readable.from([Buffer.from(text)]),
        (text) => new Blob([text]),
        Buffer.from,
        identity,
      ],
      map(applyTo("hello")),
      map((Body) => ({ method: "putObject", input: { Key: "k", Body } })),
      map(callS3),
      map(sentText),
      forEach(expect("hello")),
    ));

  test("gives a stream with the methods of the AWS SDK", () =>
    pipe(
      [
        callProp("transformToString"),
        callProp("transformToString", "base64"),
        pipe(callProp("transformToByteArray"), size),
        pipe(callProp("transformToWebStream"), text),
        text,
      ],
      map(readObject),
      expect(["hello", "aGVsbG8=", 5, "hello", "hello"]),
    ));

  test("gives Expires as a Date, undefined when it is not one", () =>
    pipe(
      ["Fri, 02 Jan 2026 03:04:05 GMT", "never"],
      map(expiresOf),
      expect([
        {
          Expires: new Date("2026-01-02T03:04:05Z"),
          ExpiresString: "Fri, 02 Jan 2026 03:04:05 GMT",
        },
        { ExpiresString: "never" },
      ]),
    ));

  test("creates a bucket in the region of the client", () =>
    pipe(
      [
        {},
        { options: { ...config, region: "us-east-1" } },
        {
          input: {
            CreateBucketConfiguration: { LocationConstraint: "eu-west-2" },
          },
        },
      ],
      map(locationOf),
      expect(["eu-west-1", undefined, "eu-west-2"]),
    ));

  test("puts the bucket in the path with forcePathStyle", () =>
    pipe(
      { method: "headBucket", options: { ...config, forcePathStyle: true } },
      callS3,
      get("requests.0.url"),
      ({ host, pathname }) => host + pathname,
      expect("s3.eu-west-1.amazonaws.com/b/"),
    ));
});
