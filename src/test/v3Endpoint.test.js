import { directory, setEnv } from "../../test/fakeAwsEnv.js";
import assert from "node:assert/strict";
import { join } from "node:path";
import { describe, mock, test } from "node:test";
import {
  assign,
  forEach,
  get,
  map,
  noop,
  pipe,
  reject,
  tap,
  tryCatch,
} from "riocuru";
import * as sdkAccount from "@aws-sdk/client-account";
import * as sdkCloudwatchLogs from "@aws-sdk/client-cloudwatch-logs";
import * as sdkDynamodb from "@aws-sdk/client-dynamodb";
import * as sdkLambda from "@aws-sdk/client-lambda";
import * as sdkS3 from "@aws-sdk/client-s3";
import * as sdkSns from "@aws-sdk/client-sns";
import * as account from "@grucloud/aws-client-account/v3";
import * as cloudwatchLogs from "@grucloud/aws-client-cloudwatch-logs/v3";
import * as dynamodb from "@grucloud/aws-client-dynamodb/v3";
import * as lambda from "@grucloud/aws-client-lambda/v3";
import * as s3 from "@grucloud/aws-client-s3/v3";
import * as sns from "@grucloud/aws-client-sns/v3";
import { config, expect } from "../../test/mock.js";

// The endpoints of our clients are the ones of the AWS SDK.

const VARIABLES = [
  "AWS_ENDPOINT_URL",
  "AWS_ENDPOINT_URL_CLOUDWATCH_LOGS",
  "AWS_IGNORE_CONFIGURED_ENDPOINT_URLS",
  "AWS_PROFILE",
];

const clearSettings = () =>
  pipe(
    VARIABLES,
    forEach((name) => delete process.env[name]),
  );

// Our client has no / after the bucket, which is the same for S3.
const toText = ({ protocol, hostname, port = "", path }) =>
  `${protocol}//${hostname}:${port}${path.replace(/\/bucket\/$/, "/bucket")}`;

const createHandler = () => ({
  handle: mock.fn(() => reject(new Error("not sent"))),
});

const send = tryCatch(
  ({ library, name, action, input, options, requestHandler }) =>
    new library[name + "Client"]({
      ...config,
      maxAttempts: 1,
      requestHandler,
      ...options,
    }).send(new library[action + "Command"](input)),
  noop,
);

const requestOf = pipe(
  assign({ requestHandler: createHandler }),
  tap(send),
  get("requestHandler.handle.mock.calls.0.arguments.0"),
);

const toAddress = pipe(
  ({ protocol, hostname, port, path }) =>
    new URL(`${protocol}//${hostname}:${port ?? ""}${path}`),
  get("href"),
);

const urlOf = pipe(requestOf, toText);

const same = ({ libraries, ...context }) =>
  pipe(
    libraries,
    map((library) => urlOf({ ...context, library })),
    ([ours, theirs]) => assert.equal(ours, theirs),
  );

const SNS = { libraries: [sns, sdkSns], name: "SNS", action: "ListTopics" };

const S3 = { libraries: [s3, sdkS3], name: "S3" };

const GET_OBJECT = {
  action: "GetObject",
  input: { Bucket: "bucket", Key: "a b/c" },
};

const REQUESTS = [
  SNS,
  {
    libraries: [dynamodb, sdkDynamodb],
    name: "DynamoDB",
    action: "ListTables",
  },
  {
    libraries: [lambda, sdkLambda],
    name: "Lambda",
    action: "GetFunction",
    input: { FunctionName: "f" },
  },
  {
    libraries: [account, sdkAccount],
    name: "Account",
    action: "ListRegions",
  },
  { ...S3, ...GET_OBJECT, style: { forcePathStyle: true } },
  { ...S3, ...GET_OBJECT, style: { forcePathStyle: false } },
  {
    ...S3,
    action: "ListObjectsV2",
    input: { Bucket: "bucket" },
    style: { forcePathStyle: false },
  },
  { ...S3, action: "ListBuckets", input: {} },
];

const ENDPOINTS = [
  "https://proxy.example.com",
  "https://proxy.example.com:8443/aws/v1",
  "https://proxy.example.com/aws/",
  "https://proxy.example.com/a%20b",
  "https://proxy.example.com/aws?ignored=1",
  "http://127.0.0.1:4566/aws",
  "http://[::1]:4566",
  { url: "https://proxy.example.com/aws" },
  { protocol: "https:", hostname: "proxy.example.com", path: "/aws" },
  { protocol: "http:", hostname: "proxy.example.com", port: 81, path: "/" },
  { protocol: "http:", hostname: "proxy.example.com:81", path: "/" },
  "",
  null,
];

// The AWS SDK refuses the first one, and sends the others to another host:
// proxy.example.comv1 and proxy.example.comundefined.
const REPAIRED = [
  [{ protocol: "https", path: "/" }, "https://proxy.example.com/"],
  [{ protocol: "https:", path: "v1" }, "https://proxy.example.com/v1/"],
  [
    { protocol: "http", port: 81, path: "v1" },
    "http://proxy.example.com:81/v1/",
  ],
  [{ protocol: "https://" }, "https://proxy.example.com/"],
  [{}, "https://proxy.example.com/"],
];

const signatureOf = pipe(
  (endpoint) => ({
    library: lambda,
    name: "Lambda",
    action: "GetFunction",
    input: { FunctionName: "f" },
    options: { endpoint },
  }),
  requestOf,
  get("headers.authorization"),
);

const PROFILES = {
  AWS_CONFIG_FILE: join(directory, "fixtures", "v3-config"),
};

const withSettings = pipe(
  tap(clearSettings),
  tap(
    pipe(get("settings"), (settings) => ({ ...PROFILES, ...settings }), setEnv),
  ),
  ({ options, request = SNS }) => ({ ...request, options }),
  same,
);

const CLOUDWATCH_LOGS = {
  libraries: [cloudwatchLogs, sdkCloudwatchLogs],
  name: "CloudWatchLogs",
  action: "DescribeLogGroups",
};

const NAMED = [
  { AWS_ENDPOINT_URL_CLOUDWATCH_LOGS: "https://env.example.com/logs" },
  { AWS_PROFILE: "services" },
];

const withNamedSettings = (settings) =>
  withSettings({ settings, request: CLOUDWATCH_LOGS });

const IGNORE = "AWS_IGNORE_CONFIGURED_ENDPOINT_URLS";

const ENVIRONMENT = { AWS_ENDPOINT_URL: "https://env.example.com/aws" };

const SETTINGS = [
  { settings: {} },
  { settings: { AWS_PROFILE: "ignored" } },
  { settings: { AWS_PROFILE: "ignored", ...ENVIRONMENT } },
  { settings: { AWS_PROFILE: "ignored", [IGNORE]: "false" } },
  { settings: { AWS_PROFILE: "ignored", [IGNORE]: "yes" } },
  {
    settings: { AWS_PROFILE: "ignored" },
    options: { endpoint: "https://code.example.com" },
  },
  {
    settings: { AWS_PROFILE: "ignored" },
    options: { ignoreConfiguredEndpointUrls: false },
  },
  { settings: { AWS_PROFILE: "unclear" } },
  { settings: { [IGNORE]: "true" } },
  { settings: ENVIRONMENT },
  { settings: ENVIRONMENT, options: { endpoint: "" } },
  { settings: ENVIRONMENT, options: { endpoint: null } },
  { settings: ENVIRONMENT, options: { ignoreConfiguredEndpointUrls: true } },
  {
    settings: ENVIRONMENT,
    options: {
      ignoreConfiguredEndpointUrls: true,
      endpoint: "https://code.example.com",
    },
  },
];

const sameEach = (endpoint) =>
  pipe(
    REQUESTS,
    map(({ style, ...request }) => ({
      ...request,
      options: { ...style, endpoint },
    })),
    map(same),
    (checks) => Promise.all(checks),
  );

const WITH_AND_WITHOUT_SLASH = [
  "https://a.example.com/aws",
  "https://a.example.com/aws/",
];

describe("the endpoint, as with the AWS SDK", () => {
  test("keeps its path", () => pipe(ENDPOINTS, map.series(sameEach)));

  test("repairs the parts of an address", () =>
    pipe(
      REPAIRED,
      forEach(([parts, expected]) =>
        pipe(
          {
            ...SNS,
            library: sns,
            options: { endpoint: { hostname: "proxy.example.com", ...parts } },
          },
          requestOf,
          toAddress,
          expect(expected),
        ),
      ),
    ));

  test("needs a hostname", () =>
    assert.rejects(
      new sns.SNS({ ...config, endpoint: { protocol: "https:" } }).listTopics(),
      { name: "TypeError", message: "Expected an endpoint with a hostname" },
    ));

  test("signs a path without its empty segments", (context) =>
    pipe(
      WITH_AND_WITHOUT_SLASH,
      tap(() => context.mock.timers.enable({ apis: ["Date"] })),
      tap(() => context.mock.method(crypto, "randomUUID", () => "id")),
      map(signatureOf),
      ([without, with_]) => assert.equal(without, with_),
    ));

  test("has the name of its service, without spaces", () =>
    pipe(NAMED, map.series(withNamedSettings)));

  test("is ignored in the environment and in the files on demand", () =>
    pipe(SETTINGS, map.series(withSettings)));
});
