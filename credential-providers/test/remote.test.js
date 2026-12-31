import "../../test/fakeAwsEnv.js";
import assert from "node:assert/strict";
import { once } from "node:events";
import { rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, afterEach, before, describe, test } from "node:test";
import {
  all,
  applyTo,
  callProp,
  eq,
  first,
  forEach,
  get,
  map,
  omit,
  pick,
  pipe,
  size,
  switchCase,
  tap,
  tryCatch,
} from "riocuru";
import * as sdk from "@aws-sdk/credential-providers";
import * as own from "@grucloud/credential-providers";

// The roles of a container and of an instance, with the settings and the failures of the AWS SDK

const ROLE = {
  AccessKeyId: "KEY",
  SecretAccessKey: "SECRET",
  Token: "token",
  Expiration: "2099-01-01T00:00:00Z",
};

const role = (fields) => [200, JSON.stringify({ ...ROLE, ...fields })];

const SECURITY = "/latest/meta-data/iam/security-credentials/";

const ANSWERS = {
  "PUT /latest/api/token": [200, "metadata-token"],
  [`GET ${SECURITY}`]: [200, "my-role"],
  [`GET ${SECURITY}my-role`]: role(),
  "GET /container": role(),
};

const current = { answers: {}, requests: [] };

const nameOf = ({ method, url }) => `${method} ${url}`;

const hasToken = get(["headers", "x-aws-ec2-metadata-token"]);

const authorization = get(["headers", "authorization"]);

const keepRequest = tap((request) => {
  current.requests.push([
    nameOf(request),
    Boolean(hasToken(request)),
    authorization(request),
  ]);
});

// Each address gives its answers in order, then the last one again.
const nextAnswer = switchCase(eq(size, 1), first, callProp("shift"));

const answerTo = pipe(
  nameOf,
  (name) => pipe(current, get(["answers", name])),
  nextAnswer,
);

// 0 is without an answer.
const reply = (response) =>
  tap.if(first, ([status, body]) => response.writeHead(status).end(body));

const server = createServer((...[request, response]) =>
  pipe(request, keepRequest, answerTo, reply(response)),
).listen(0, "127.0.0.1");
// eslint-disable-next-line riocuru/no-imperative-control-flow -- The tests need its port.
await once(server, "listening");

after(() => {
  server.closeAllConnections();
  server.close();
});

const url = `http://127.0.0.1:${server.address().port}`;

// The AWS SDK reads a file once: each test has its own.
const fileOf = (name) => join(tmpdir(), `aws-client-${process.pid}-${name}`);

const FILES = {
  endpoint: `ec2_metadata_service_endpoint = ${url}`,
  noImdsV1: "ec2_metadata_v1_disabled = true",
};

const tokenFile = fileOf("token");

before(() => writeFile(tokenFile, "from-a-file"));

after(() => rm(tokenFile));

const eachFile = (use) => () => pipe(FILES, Object.entries, forEach(use));

before(
  eachFile(([name, setting]) =>
    writeFile(fileOf(name), `[default]\n${setting}`),
  ),
);

after(eachFile(([name]) => rm(fileOf(name))));

const KEYS = [
  "AWS_ACCESS_KEY_ID",
  "AWS_SECRET_ACCESS_KEY",
  "AWS_SESSION_TOKEN",
];

const initial = pipe(process, get("env"), omit(KEYS));

const useEnv = (variables) => {
  process.env = { ...initial, ...variables };
};

afterEach(() => useEnv({}));

const INSTANCE = { AWS_EC2_METADATA_SERVICE_ENDPOINT: url };

const CONTAINER = { AWS_CONTAINER_CREDENTIALS_FULL_URI: `${url}/container` };

const toList = (answer) => [answer];

const DEFAULTS = pipe(ANSWERS, map(toList));

const useAnswers = (answers) => {
  current.requests = [];
  current.answers = structuredClone({ ...DEFAULTS, ...answers });
};

const FIELDS = [
  "accessKeyId",
  "secretAccessKey",
  "sessionToken",
  "expiration",
  "accountId",
];

const load = tryCatch(
  pipe(
    ({ library, provider = "fromNodeProviderChain", options }) =>
      library[provider]({ timeout: 100, ...options }),
    applyTo(),
    pick(FIELDS),
  ),
  pick(["name"]),
);

const run = ({ env = INSTANCE, answers, options, provider }) =>
  map.series(
    pipe(
      (library) => ({ library, options, provider }),
      tap(() => useEnv(env)),
      tap(() => useAnswers(answers)),
      all({ result: load, requests: () => current.requests }),
    ),
  );

const TOKEN = "PUT /latest/api/token";

const MY_ROLE = `GET ${SECURITY}my-role`;

const refused = (status) => ({ answers: { [TOKEN]: [[status, "no"]] } });

const FAILED = [500, ""];

const SILENT = [0];

const SAME = {
  "AWS_EC2_METADATA_DISABLED=TRUE": {
    env: { ...INSTANCE, AWS_EC2_METADATA_DISABLED: "TRUE" },
  },
  "AWS_EC2_METADATA_DISABLED=1": {
    env: { ...INSTANCE, AWS_EC2_METADATA_DISABLED: "1" },
  },
  "AWS_EC2_METADATA_DISABLED=false": {
    env: { ...INSTANCE, AWS_EC2_METADATA_DISABLED: "false" },
  },
  "a token refused with 400": refused(400),
  "a token refused with 403": refused(403),
  "a token refused with 500": refused(500),
  "no answer for the token": refused(0),
  AWS_EC2_METADATA_V1_DISABLED: {
    ...refused(403),
    env: { ...INSTANCE, AWS_EC2_METADATA_V1_DISABLED: "true" },
  },
  "AWS_EC2_METADATA_V1_DISABLED=false": {
    ...refused(403),
    env: { ...INSTANCE, AWS_EC2_METADATA_V1_DISABLED: "false" },
  },
  ec2_metadata_v1_disabled: {
    ...refused(403),
    env: { ...INSTANCE, AWS_CONFIG_FILE: fileOf("noImdsV1") },
  },
  ec2MetadataV1Disabled: {
    ...refused(403),
    options: { ec2MetadataV1Disabled: true },
  },
  ec2_metadata_service_endpoint: {
    env: { AWS_CONFIG_FILE: fileOf("endpoint") },
  },
  "the account of the instance": {
    answers: { [MY_ROLE]: [role({ AccountId: "123456789012" })] },
  },
  "an instance without expiration": {
    answers: { [MY_ROLE]: [role({ Expiration: undefined })] },
  },
  "an instance which fails once": {
    answers: { [MY_ROLE]: [FAILED, role()] },
  },
  "an instance which fails once, with maxRetries": {
    answers: { [MY_ROLE]: [FAILED, role()] },
    options: { maxRetries: 1 },
  },
  "a container which fails once": {
    env: CONTAINER,
    answers: { "GET /container": [FAILED, role()] },
  },
  "a container which does not answer once": {
    env: CONTAINER,
    answers: { "GET /container": [SILENT, role()] },
  },
  "the account of a container": {
    env: CONTAINER,
    answers: { "GET /container": [role({ AccountId: "123456789012" })] },
  },
  "fromHttp and the variables": { provider: "fromHttp", env: CONTAINER },
  "fromHttp and its options": {
    provider: "fromHttp",
    env: {},
    options: {
      awsContainerCredentialsFullUri: `${url}/container`,
      awsContainerAuthorizationToken: "option",
    },
  },
  "fromHttp and a file of token in the options": {
    provider: "fromHttp",
    env: { ...CONTAINER, AWS_CONTAINER_AUTHORIZATION_TOKEN: "variable" },
    options: { awsContainerAuthorizationTokenFile: tokenFile },
  },
  "fromHttp without address": { provider: "fromHttp", env: {} },
  "fromHttp and an error": {
    provider: "fromHttp",
    env: CONTAINER,
    options: { maxRetries: 0 },
    answers: { "GET /container": [FAILED] },
  },
  "fromContainerMetadata and the variables": {
    provider: "fromContainerMetadata",
    env: CONTAINER,
  },
  "fromContainerMetadata without variable": {
    provider: "fromContainerMetadata",
    env: {},
  },
  "fromContainerMetadata and maxRetries": {
    provider: "fromContainerMetadata",
    env: CONTAINER,
    options: { maxRetries: 1 },
    answers: { "GET /container": [FAILED, role()] },
  },
  "fromInstanceMetadata, before the variables": {
    provider: "fromInstanceMetadata",
    env: { ...INSTANCE, AWS_ACCESS_KEY_ID: "A", AWS_SECRET_ACCESS_KEY: "s" },
  },
  "fromInstanceMetadata and maxRetries": {
    provider: "fromInstanceMetadata",
    options: { maxRetries: 1 },
    answers: { [MY_ROLE]: [FAILED, role()] },
  },
  "fromInstanceMetadata and ec2MetadataV1Disabled": {
    provider: "fromInstanceMetadata",
    options: { ec2MetadataV1Disabled: true },
    ...refused(403),
  },
};

describe("the same result as the AWS SDK with", () =>
  pipe(
    SAME,
    Object.entries,
    forEach(([name, context]) =>
      test(name, () =>
        pipe([own, sdk], run(context), ([actual, expected]) =>
          assert.deepEqual(actual, expected),
        ),
      ),
    ),
  ));

const answerOf = (answer) => ({
  env: CONTAINER,
  answers: { "GET /container": [answer] },
});

const FAILURES = [
  ["invalid JSON", answerOf([200, "SECRET"]), /returned invalid JSON\.$/],
  [
    "an answer without a token",
    answerOf(role({ Token: undefined })),
    /returned invalid credentials/,
  ],
  [
    "an invalid expiration",
    answerOf(role({ Expiration: "SECRET" })),
    /returned an invalid expiration/,
  ],
  [
    "an invalid address",
    { env: { AWS_CONTAINER_CREDENTIALS_FULL_URI: "nowhere" } },
    /address of the container credentials is not valid/,
  ],
  [
    "a file of token which is missing",
    { env: { ...CONTAINER, AWS_CONTAINER_AUTHORIZATION_TOKEN_FILE: "/none" } },
    /The file of the token cannot be read: ENOENT/,
  ],
  [
    "a token on two lines",
    {
      env: {
        ...CONTAINER,
        AWS_CONTAINER_AUTHORIZATION_TOKEN: "SECRET\r\na: b",
      },
    },
    /has an invalid character/,
  ],
  [
    "an unknown mode",
    { env: { AWS_EC2_METADATA_SERVICE_ENDPOINT_MODE: "IPv9" } },
    /is IPv4 or IPv6/,
  ],
  [
    "a file of a web identity which is missing",
    { env: { AWS_WEB_IDENTITY_TOKEN_FILE: "/none", AWS_ROLE_ARN: "role" } },
    /The file of the token cannot be read: ENOENT/,
  ],
];

const matches = (pattern) => (text) => assert.match(text, pattern);

const isSafe = (pattern) =>
  pipe(
    tap(({ name }) => assert.equal(name, "CredentialsProviderError")),
    get("message"),
    tap(matches(pattern)),
    tap(matches(/^(?!.*SECRET)/s)),
    Boolean,
  );

const reject = ({ env, answers }) =>
  pipe(
    env,
    useEnv,
    () => useAnswers(answers),
    () => ({ maxRetries: 0 }),
    own.fromNodeProviderChain,
    applyTo(),
  );

describe("a CredentialsProviderError, without the secrets, for", () =>
  pipe(
    FAILURES,
    forEach(([name, context, pattern]) =>
      test(name, () => assert.rejects(() => reject(context), isSafe(pattern))),
    ),
  ));
