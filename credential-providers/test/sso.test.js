import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { chmod, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import {
  pipe,
  all,
  applyTo,
  assign,
  callProp,
  flatten,
  forEach,
  get,
  keys,
  map,
  objOf,
  omit,
  pick,
  pluck,
  switchCase,
  tap,
  tryCatch,
  when,
  reject,
  startsWith,
} from "riocuru";
import * as sdk from "@aws-sdk/credential-providers";
import { fromIni } from "@grucloud/credential-providers";
import { directory, setEnv } from "../../test/fakeAwsEnv.js";

// Compare with the AWS SDK, without network: same files, same requests.

const home = join(tmpdir(), `credential-providers-sso-${process.pid}`);

test.after(() => rm(home, { recursive: true }));

// The AWS SDK reads the sessions of the default file.
setEnv({ HOME: home, AWS_CONFIG_FILE: join(directory, "fixtures", "sso") });

// A request which is not answered by the test fails.
globalThis.fetch = () => Promise.reject(new Error("No network in the tests"));

const cache = join(home, ".aws", "sso", "cache");

test.before(() => mkdir(cache, { recursive: true }));

const fileOf = (key) =>
  join(cache, createHash("sha1").update(key).digest("hex") + ".json");

const inMinutes = (count) => new Date(Date.now() + count * 60e3).toISOString();

// What "aws sso login" writes
const client = {
  clientId: "id",
  clientSecret: "secret",
  refreshToken: "again",
};

const tokens = {
  corp: { accessToken: "CORP", expiresAt: inMinutes(60) },
  "https://legacy.awsapps.com/start": {
    accessToken: "LEGACY",
    expiresAt: inMinutes(60),
  },
  "https://expired.awsapps.com/start": {
    accessToken: "OLD",
    expiresAt: inMinutes(-1),
  },
  renewed: { ...client, accessToken: "OLD", expiresAt: inMinutes(-1) },
  shared: { ...client, accessToken: "OLD", expiresAt: inMinutes(1) },
  refused: { ...client, accessToken: "OLD", expiresAt: inMinutes(-1) },
  soon: { ...client, accessToken: "SOON", expiresAt: inMinutes(4) },
  fips: { ...client, accessToken: "OLD", expiresAt: inMinutes(1) },
  cooldown: { ...client, accessToken: "SOON", expiresAt: inMinutes(4) },
};

const login = (key) => writeFile(fileOf(key), JSON.stringify(tokens[key]));

const loginAll = () => pipe(tokens, keys, forEach(login));

const expect = (expected) => (value) => assert.deepEqual(value, expected);

const expiration = Date.UTC(2099, 0, 1);

const credentials = {
  accessKeyId: "SSO",
  secretAccessKey: "s",
  sessionToken: "t",
  expiration,
};

const answers = {
  credentials: { status: 200, body: { roleCredentials: credentials } },
  token: {
    status: 200,
    body: { accessToken: "NEW", expiresIn: 3600, refreshToken: "next" },
  },
  refused: {
    status: 400,
    body: { error: "invalid_grant", error_description: "Refused" },
  },
};

const answerName = switchCase(
  pipe(get("host"), startsWith("oidc")),
  "token",
  "credentials",
);

const answerWith = (overrides) => (request) =>
  pipe({ ...answers, ...overrides }, get([answerName(request)]));

const summary = all({
  method: get("method"),
  host: get("host"),
  path: get("path"),
  query: get("query"),
  token: get(["headers", "x-amz-sso_bearer_token"]),
  body: pipe(get("body"), when(Boolean, JSON.parse)),
});

const keepIn = (requests) => (request) => requests.push(request);

const sdkResponse = ({ status, body }) => ({
  response: {
    statusCode: status,
    headers: { "content-type": "application/json" },
    body: Readable.from([Buffer.from(JSON.stringify(body))]),
  },
});

const respondWith = ({ requests, answer }) =>
  pipe(summary, tap(keepIn(requests)), answer);

const toResponse = ({ status, body }) => Response.json(body, { status });

const fromFetch = (...[url, request]) => ({
  ...request,
  host: url.host,
  path: url.pathname,
  query: Object.fromEntries(url.searchParams),
});

const fromSdk = ({ method, hostname, path, query, headers, body }) => ({
  method,
  host: hostname,
  path,
  query: { ...query },
  headers,
  body,
});

// The transport of this package, and the one of the SDK
const transports = (context) => ({
  fetch: pipe(fromFetch, respondWith(context), toResponse),
  requestHandler: { handle: pipe(fromSdk, respondWith(context), sdkResponse) },
});

const observe =
  (create) =>
  ({ profile, answer = answerWith({}) }) =>
    pipe(
      { requests: [] },
      assign({
        result: ({ requests }) =>
          tryCatch(
            pipe(
              create({
                profile,
                clientConfig: transports({ requests, answer }),
              }),
              omit(["$source"]),
            ),
            pick(["name", "message"]),
          )(),
      }),
    );

const compare = (options) =>
  pipe(
    options,
    tap(loginAll),
    observe(fromIni),
    objOf("ours"),
    tap(loginAll),
    assign({ theirs: () => pipe(options, observe(sdk.fromIni)) }),
    tap(({ ours, theirs }) => assert.deepEqual(ours, theirs)),
    get("ours"),
  );

const result = { ...credentials, expiration: new Date(expiration) };

const credentialsRequest = {
  method: "GET",
  host: "portal.sso.eu-west-1.amazonaws.com",
  path: "/federation/credentials",
  query: { role_name: "admin", account_id: "123456789012" },
  token: "CORP",
  body: undefined,
};

test("exchanges the token of a session, as the AWS SDK does", () =>
  pipe(
    { profile: "corp" },
    compare,
    expect({ result, requests: [credentialsRequest] }),
  ));

test("exchanges the token of a profile without session", () =>
  pipe(
    { profile: "legacy" },
    compare,
    expect({
      result,
      requests: [
        {
          ...credentialsRequest,
          host: "portal.sso.us-east-1.amazonaws.com",
          query: { role_name: "read only", account_id: "123456789012" },
          token: "LEGACY",
        },
      ],
    }),
  ));

const readText = (encoding) => (file) => readFile(file, encoding);

const readToken = pipe(fileOf, readText("utf8"), JSON.parse);

test("renews a token which has expired, and saves the new one", () =>
  pipe(
    { profile: "renewed" },
    compare,
    expect({
      result,
      requests: [
        {
          method: "POST",
          host: "oidc.cn-north-1.amazonaws.com.cn",
          path: "/token",
          query: {},
          token: undefined,
          body: { ...client, grantType: "refresh_token" },
        },
        {
          ...credentialsRequest,
          host: "portal.sso.cn-north-1.amazonaws.com.cn",
          token: "NEW",
        },
      ],
    }),
  ));

const ours = (options) => observe(fromIni)(options);

test("the new token is in the file, for the next process", () =>
  pipe(
    { profile: "renewed" },
    tap(loginAll),
    ours,
    () => "renewed",
    readToken,
    tap(({ expiresAt }) => assert.ok(new Date(expiresAt) > new Date())),
    omit(["expiresAt"]),
    expect({ ...client, accessToken: "NEW", refreshToken: "next" }),
  ));

test("two profiles of a session renew its token once", () =>
  pipe(
    [{ profile: "shared1" }, { profile: "shared2" }],
    tap(loginAll),
    map(ours),
    map(pipe(get("requests"), pluck("path"))),
    flatten,
    callProp("sort"),
    expect(["/federation/credentials", "/federation/credentials", "/token"]),
  ));

const refuse = answerWith({ token: answers.refused });

test("a token which cannot be renewed is used until it expires", () =>
  pipe(
    { profile: "soon", answer: refuse },
    compare,
    get("requests"),
    pluck("token"),
    expect([undefined, "SOON"]),
  ));

const COOLDOWN = { profile: "cooldown", answer: refuse };

const hostsOf = pipe(compare, get("requests"), pluck("host"));

test("the environment chooses the FIPS endpoints", () =>
  pipe(
    { profile: "fips" },
    tap(() => {
      process.env.AWS_USE_FIPS_ENDPOINT = "true";
    }),
    tryCatch(hostsOf, reject, () => {
      delete process.env.AWS_USE_FIPS_ENDPOINT;
    }),
    expect([
      "oidc-fips.us-west-2.amazonaws.com",
      "portal.sso-fips.us-west-2.amazonaws.com",
    ]),
  ));

test("a renewal which fails is tried again after 30 seconds", (t) =>
  pipe(
    [0, 10e3, 25e3],
    tap(() => t.mock.timers.enable({ apis: ["Date"], now: Date.now() })),
    map.series((time) =>
      pipe(
        COOLDOWN,
        tap(() => t.mock.timers.tick(time)),
        hostsOf,
      ),
    ),
    expect([
      ["oidc.eu-west-1.amazonaws.com", "portal.sso.eu-west-1.amazonaws.com"],
      ["portal.sso.eu-west-1.amazonaws.com"],
      ["oidc.eu-west-1.amazonaws.com", "portal.sso.eu-west-1.amazonaws.com"],
    ]),
  ));

const fails = ({ message, ...options }) =>
  pipe(
    options,
    ours,
    get("result"),
    tap(({ name }) => assert.equal(name, "CredentialsProviderError")),
    ({ message: actual }) => assert.match(actual, message),
  );

const answerCredentials = (credentials) => answerWith({ credentials });

const failures = [
  { profile: "never", message: /is invalid\. To refresh .* 'aws sso login'/ },
  { profile: "legacy-never", message: /is invalid\. To refresh/ },
  { profile: "legacy-expired", message: /has expired\. To refresh/ },
  { profile: "refused", answer: refuse, message: /has expired\. To refresh/ },
  { profile: "no-session", message: /^Sso session 'missing' could not be/ },
  { profile: "no-role", message: /Required parameters .*"sso_role_name"/ },
  {
    profile: "corp",
    answer: answerCredentials({
      status: 401,
      body: { message: "Session token not found or invalid" },
    }),
    message: /status 401\. Session token not found or invalid$/,
  },
  {
    profile: "corp",
    answer: answerCredentials({ status: 200, body: {} }),
    message: /^SSO returns an invalid temporary credential\.$/,
  },
];

// Logged in once: the failures read the same files at the same time.
test("the errors tell what to do", () =>
  pipe(failures, tap(loginAll), forEach(fails)));

test("an error which is not JSON shows its status", () =>
  assert.rejects(
    pipe(
      {
        profile: "corp",
        clientConfig: {
          fetch: () => Promise.resolve(new Response("<html>", { status: 502 })),
        },
      },
      fromIni,
      applyTo(),
    ),
    { message: "The SSO request failed with the status 502." },
  ));

const rolesSource = (...[source, { RoleArn }]) =>
  Promise.resolve({
    accessKeyId: source.accessKeyId,
    secretAccessKey: RoleArn,
  });

const answerFetch = () =>
  Promise.resolve(Response.json(answers.credentials.body));

test("a role can use an SSO profile as its source", () =>
  pipe(
    {
      profile: "assumed",
      roleAssumer: rolesSource,
      clientConfig: { fetch: answerFetch },
    },
    tap(loginAll),
    fromIni,
    applyTo(),
    get("accessKeyId"),
    expect("SSO"),
  ));

const readOnly = { ...client, accessToken: "OLD", expiresAt: inMinutes(-1) };

const setMode = (mode) => (file) => chmod(file, mode);

const loginReadOnly = pipe(
  () => "read-only",
  fileOf,
  tap((file) => writeFile(file, JSON.stringify(readOnly))),
  tap(setMode(0o400)),
);

const globalFetch = (requests) =>
  transports({ requests, answer: answerWith({}) }).fetch;

test("a token file which cannot be written, with the global fetch", (t) =>
  pipe(
    [],
    tap((requests) =>
      t.mock.method(globalThis, "fetch", globalFetch(requests)),
    ),
    tap(loginReadOnly),
    tap(pipe(() => ({ profile: "read-only" }), fromIni, applyTo())),
    pluck("token"),
    expect([undefined, "NEW"]),
  ));
