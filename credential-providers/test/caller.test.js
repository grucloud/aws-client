import { files, setEnv } from "../../test/fakeAwsEnv.js";
import test from "node:test";
import assert from "node:assert/strict";
import { Readable } from "node:stream";
import {
  all,
  applyTo,
  assign,
  callProp,
  forEach,
  get,
  map,
  objOf,
  pick,
  pipe,
  tap,
} from "riocuru";
import * as sdkSns from "@aws-sdk/client-sns";
import * as sdk from "@aws-sdk/credential-providers";
import * as sns from "@grucloud/aws-client-sns/v3";
import * as own from "@grucloud/credential-providers";

// A client gives its configuration to its provider of credentials: callerClientConfig

setEnv({
  AWS_CONFIG_FILE: files.configFilepath,
  AWS_SHARED_CREDENTIALS_FILE: files.filepath,
});

const PAIRS = [
  { sns, providers: own },
  { sns: sdkSns, providers: sdk },
  // Each half works with the other one.
  { sns, providers: sdk },
  { sns: sdkSns, providers: own },
];

const ANSWERS = {
  AssumeRole:
    "<AssumeRoleResponse><AssumeRoleResult><Credentials><AccessKeyId>ROLE</AccessKeyId><SecretAccessKey>s</SecretAccessKey></Credentials></AssumeRoleResult></AssumeRoleResponse>",
  ListTopics:
    "<ListTopicsResponse><ListTopicsResult><Topics/></ListTopicsResult></ListTopicsResponse>",
};

const encode = (text) => Buffer.from(text);

const answerTo = ({ body }) =>
  pipe(
    ANSWERS,
    get([new URLSearchParams(String(body)).get("Action")]),
    encode,
    (bytes) => ({
      response: {
        statusCode: 200,
        headers: {},
        body: Readable.from([bytes]),
      },
    }),
  );

const summary = all({
  host: get("hostname"),
  key: pipe(
    get("headers.authorization"),
    callProp("match", /Credential=(\w+)/),
    get(1),
  ),
});

const addTo = (list) => (value) => list.push(value);

const handlerOf = (requests) => ({
  handle: pipe(tap(pipe(summary, addTo(requests))), answerTo),
});

// => the hosts, and the keys which sign the requests
const listTopics = ({ sns, ...config }) =>
  pipe(
    { requests: [] },
    tap(({ requests }) =>
      new sns.SNSClient({
        region: "eu-north-1",
        ...config,
        requestHandler: handlerOf(requests),
      }).send(new sns.ListTopicsCommand({})),
    ),
    get("requests"),
  );

const params = { RoleArn: "arn:aws:iam::123456789012:role/dev" };

const expect = (expected) => (value) => assert.deepEqual(value, expected);

test("a role is assumed in the region, and with the requestHandler, of the client", () =>
  pipe(
    PAIRS,
    map(
      pipe(
        ({ sns, providers }) => ({
          sns,
          credentials: providers.fromTemporaryCredentials({ params }),
        }),
        listTopics,
      ),
    ),
    forEach(
      expect([
        { host: "sts.eu-north-1.amazonaws.com", key: "ENVIRONMENT" },
        { host: "sns.eu-north-1.amazonaws.com", key: "ROLE" },
      ]),
    ),
  ));

const keyOf = (options) => (profile) =>
  pipe({ ...options, profile }, listTopics, get("0.key"));

test("one fromIni gives to each client the credentials of its profile", () =>
  pipe(
    PAIRS,
    map(({ sns, providers }) =>
      pipe(
        ["static", "both", "static"],
        map.series(keyOf({ sns, credentials: providers.fromIni() })),
      ),
    ),
    forEach(expect(["STATIC", "CREDENTIALS", "STATIC"])),
  ));

const CREDENTIALS = { accessKeyId: "A", secretAccessKey: "s" };

// Keeps what a provider receives
const recorder = (calls) =>
  pipe(tap(addTo(calls)), () => Promise.resolve(CREDENTIALS));

const createClient = ({ SNSClient, calls }) =>
  new SNSClient({
    region: "eu-north-1",
    profile: "static",
    credentials: recorder(calls),
  });

const observe = (load) =>
  pipe(
    pick(["SNSClient"]),
    assign({ calls: () => [] }),
    assign({ client: createClient }),
    tap(load),
    get("calls.0"),
  );

const forceRefresh = true;

test("a provider gets the configuration of the client, and the options of the call", () =>
  pipe(
    [sns, sdkSns],
    map(observe(({ client }) => client.config.credentials({ forceRefresh }))),
    map(
      all({
        forceRefresh: get("forceRefresh"),
        profile: get("callerClientConfig.profile"),
        region: pipe(get("callerClientConfig.region"), applyTo()),
      }),
    ),
    forEach(expect({ forceRefresh, profile: "static", region: "eu-north-1" })),
  ));

test("the credentials of a client keep its configuration in another client", () =>
  pipe(
    [sns, sdkSns],
    map(
      observe(({ SNSClient, client }) =>
        new SNSClient({
          region: "us-west-2",
          credentials: client.config.credentials,
        }).config.credentials(),
      ),
    ),
    map(pipe(get("callerClientConfig.region"), applyTo())),
    forEach(expect("eu-north-1")),
  ));

test("the region of ~/.aws/credentials wins over the one of ~/.aws/config", () =>
  pipe(
    [sns, sdkSns],
    map(({ SNSClient }) => new SNSClient({ profile: "both" })),
    map(pipe(get("config.region"), applyTo())),
    forEach(expect("ap-south-1")),
  ));

const http2 = {
  metadata: { handlerProtocol: "h2" },
  handle: () => Promise.reject(new Error("STS has no HTTP/2")),
};

test("the HTTP/2 handler of a client is not used for STS", (context) =>
  pipe(
    { requestHandler: http2 },
    tap(() =>
      context.mock.method(globalThis, "fetch", () =>
        Promise.resolve(new Response(ANSWERS.AssumeRole)),
      ),
    ),
    (callerClientConfig) =>
      own.fromTemporaryCredentials({ params })({ callerClientConfig }),
    get("accessKeyId"),
    expect("ROLE"),
  ));

const expiresLater = () => new Date(Date.now() + 3600e3);

const nextRole = (state) => () =>
  Promise.resolve({
    accessKeyId: `ROLE${(state.calls += 1)}`,
    secretAccessKey: "s",
    expiration: expiresLater(),
  });

const loadProfile = (provider) => (profile) =>
  pipe({ callerClientConfig: { profile } }, provider, get("accessKeyId"));

test("invalidate reaches the roles of all the profiles, not the keys", () =>
  pipe(
    { calls: 0 },
    nextRole,
    objOf("roleAssumer"),
    own.fromIni,
    tap(({ invalidate }) => assert.equal(invalidate, undefined)),
    tap((provider) =>
      pipe(
        ["static", "role", "role"],
        map.series(loadProfile(provider)),
        expect(["STATIC", "ROLE1", "ROLE1"]),
      ),
    ),
    tap(callProp("invalidate", { accessKeyId: "ROLE1" })),
    (provider) =>
      pipe(
        ["static", "role"],
        map.series(loadProfile(provider)),
        expect(["STATIC", "ROLE2"]),
      ),
  ));
