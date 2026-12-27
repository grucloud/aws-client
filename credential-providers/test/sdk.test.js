import test from "node:test";
import assert from "node:assert/strict";
import { Readable } from "node:stream";
import {
  pipe,
  assign,
  all,
  callProp,
  eq,
  filterOut,
  first,
  flatMap,
  forEach,
  get,
  isPlainObject,
  map,
  omit,
  pick,
  tap,
  tryCatch,
  when,
} from "riocuru";
import * as sdk from "@aws-sdk/credential-providers";
import * as config from "@smithy/node-config-provider";
import { fromIni, loadConfig } from "@grucloud/credential-providers";
import { files } from "./setup.js";

// Compare with the AWS SDK, without network: same files, same result.

const expect = (expected) => (value) => assert.deepEqual(value, expected);

const same = ([actual, expected]) => assert.deepEqual(actual, expected);

const withoutUndefined = when(
  isPlainObject,
  pipe(Object.entries, filterOut(eq(get(1), undefined)), Object.fromEntries),
);

const outcome = (provider) =>
  tryCatch(
    pipe(provider, omit(["$source"]), withoutUndefined),
    pick(["name", "message"]),
  )();

const reply = `<AssumeRoleResponse><AssumeRoleResult><Credentials><AccessKeyId>ROLE</AccessKeyId><SecretAccessKey>s</SecretAccessKey><SessionToken>t</SessionToken><Expiration>2099-01-01T00:00:00Z</Expiration></Credentials><AssumedRoleUser><Arn>arn:aws:sts::123456789012:assumed-role/dev/tests</Arn></AssumedRoleUser></AssumeRoleResult></AssumeRoleResponse>`;

const scope = pipe(
  get("headers.authorization"),
  callProp("match", /Credential=(\w+)\/\d+\/([^,]+)/),
  callProp("slice", 1),
);

const summary = all({
  host: get("host"),
  scope,
  token: get(["headers", "x-amz-security-token"]),
  parameters: pipe(
    get("body"),
    (body) => new URLSearchParams(body),
    Object.fromEntries,
  ),
});

const sdkResponse = () => ({
  response: {
    statusCode: 200,
    headers: {},
    body: Readable.from([Buffer.from(reply)]),
  },
});

// The transport of this client, and the one of the SDK
const transports = (keep) => ({
  fetch: (...[{ host }, { headers, body }]) =>
    pipe({ host, headers, body }, keep, () => new Response(reply)),
  requestHandler: {
    handle: ({ hostname: host, headers, body }) =>
      pipe({ host, headers, body }, keep, sdkResponse),
  },
});

const keepIn = (requests) => (request) => requests.push(request);

const createOptions = ({ clientConfig, requests, ...options }) => ({
  ...files,
  ...options,
  clientConfig: {
    ...clientConfig,
    ...transports(pipe(summary, keepIn(requests))),
  },
});

const observe = (create) =>
  pipe(
    (options) => ({ options, requests: [] }),
    assign({
      result: ({ options, requests }) =>
        pipe({ ...options, requests }, createOptions, create, outcome),
    }),
    pick(["result", "requests"]),
  );

const compareIni = pipe(
  all([observe(fromIni), observe(sdk.fromIni)]),
  tap(same),
  first,
);

const profiles = [
  undefined,
  "static",
  "both",
  "token",
  "quoted",
  "nested",
  "unprefixed",
  "constructor",
  "__proto__",
  "process",
  "process-permanent",
  "process-version",
  "process-invalid",
  "process-expired",
  "process-text",
  "loop1",
  "lost",
  "mfa",
];

test("fromIni gives the credentials and the errors of the AWS SDK", () =>
  pipe(
    profiles,
    forEach((profile) => compareIni({ profile })),
  ));

const requestsOf = pipe(compareIni, get("requests"));

test("fromIni assumes a role as the AWS SDK does", () =>
  pipe(
    { profile: "role" },
    requestsOf,
    expect([
      {
        host: "sts.eu-central-1.amazonaws.com",
        scope: ["STATIC", "eu-central-1/sts/aws4_request"],
        token: undefined,
        parameters: {
          Action: "AssumeRole",
          Version: "2011-06-15",
          RoleArn: "arn:aws:iam::123456789012:role/dev",
          RoleSessionName: "tests",
          ExternalId: "external",
          DurationSeconds: "900",
        },
      },
    ]),
  ));

const callers = pipe(requestsOf, map(all([get("scope.0"), get("token")])));

test("fromIni assumes a role with the credentials of another role", () =>
  pipe(
    { profile: "chain" },
    callers,
    expect([
      ["STATIC", undefined],
      ["ROLE", "t"],
    ]),
  ));

test("fromIni assumes a role with the keys of the same profile", () =>
  pipe({ profile: "self" }, callers, expect([["SELF", undefined]])));

test("fromIni assumes a role with the keys of the environment", () =>
  pipe(
    { profile: "environment" },
    callers,
    expect([["ENVIRONMENT", "session"]]),
  ));

test("fromIni sends the MFA code", () =>
  pipe(
    { profile: "mfa", mfaCodeProvider: (serial) => serial.length + "000" },
    requestsOf,
    get("0.parameters"),
    pick(["SerialNumber", "TokenCode"]),
    expect({
      SerialNumber: "arn:aws:iam::123456789012:mfa/me",
      TokenCode: "32000",
    }),
  ));

test("fromIni uses the region of clientConfig first", () =>
  pipe(
    { profile: "role", clientConfig: { region: "ap-south-1" } },
    requestsOf,
    get("0.host"),
    expect("sts.ap-south-1.amazonaws.com"),
  ));

test("fromIni uses us-east-1 when there is no region", () =>
  pipe(
    { profile: "self" },
    requestsOf,
    get("0.host"),
    expect("sts.us-east-1.amazonaws.com"),
  ));

const assumer = (...[{ accessKeyId }, { RoleArn }]) =>
  Promise.resolve({ accessKeyId, secretAccessKey: RoleArn });

test("fromIni gives the parameters to roleAssumer", () =>
  compareIni({ profile: "role", roleAssumer: assumer }));

const selectors = [
  { configFileSelector: get("region") },
  { configFileSelector: get("region"), default: "none" },
  { configFileSelector: get("region"), default: () => "computed" },
  { configFileSelector: get(["s3.addressing_style"]) },
  { configFileSelector: ({ missing }) => missing.length, default: "none" },
  {
    environmentVariableSelector: get("AWS_ACCESS_KEY_ID"),
    configFileSelector: get("region"),
  },
  {
    environmentVariableSelector: get("AWS_REGION"),
    configFileSelector: (...[profile, sections]) => ({ profile, sections }),
  },
];

const valueOf =
  (load) =>
  ({ selector, ...options }) =>
    outcome(load(selector, { ...files, ...options }));

const compareConfig = pipe(
  all([valueOf(loadConfig), valueOf(config.loadConfig)]),
  same,
);

const names = [
  "static",
  "both",
  "quoted",
  "nested",
  "unprefixed",
  "nope",
  undefined,
];

const withSelectors = (options) =>
  pipe(
    selectors,
    map((selector) => ({ ...options, selector })),
  );

test("loadConfig finds the values of the AWS SDK", () =>
  pipe(
    names,
    flatMap((profile) => [
      { profile, preferredFile: "config" },
      { profile, preferredFile: "credentials" },
    ]),
    flatMap(withSelectors),
    tap((cases) => assert.equal(cases.length, 98)),
    forEach(compareConfig),
  ));
