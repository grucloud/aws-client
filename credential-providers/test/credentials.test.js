import test from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { Readable } from "node:stream";
import { STSClient, GetCallerIdentityCommand } from "@aws-sdk/client-sts";
import {
  pipe,
  all,
  applyTo,
  assign,
  callProp,
  eq,
  first,
  forEach,
  get,
  map,
  objOf,
  pick,
  pluck,
  reject,
  tap,
  tryCatch,
  when,
} from "riocuru";
import * as sdk from "@aws-sdk/credential-providers";
import { fromIni, loadConfig } from "@grucloud/credential-providers";
import { sts } from "@grucloud/aws-client-sts";
import { files } from "./setup.js";

const expect = (expected) => (value) => assert.deepEqual(value, expected);

const fails = ({ message, ...options }) =>
  assert.rejects(fromIni({ ...files, ...options }), {
    name: "CredentialsProviderError",
    message,
  });

const unsupported = [
  { profile: "sso", message: /^Profile sso uses SSO, .* does not support/ },
  { profile: "login", message: /^Profile login uses aws login/ },
  { profile: "container", message: /credential_source other than Environment/ },
];

test("the profiles which are not supported have a clear error", () =>
  pipe(unsupported, forEach(fails)));

test("a credential_process which fails shows its error, not its command", () =>
  fails({
    profile: "process-fails",
    message: "Profile process-fails credential_process failed: session expired",
  }));

test("without file, variable and default, loadConfig finds nothing", () =>
  pipe(
    { configFileSelector: get("region") },
    loadConfig,
    applyTo(),
    expect(undefined),
  ));

const inMinutes = (count) => new Date(Date.now() + count * 60e3);

// A provider whose nth call of STS returns the key ROLEn
const nextKeys = ({ state, expiration }) => ({
  accessKeyId: `ROLE${(state.calls += 1)}`,
  secretAccessKey: "s",
  expiration,
});

const counter = ({ expiration, state = { calls: 0 } }) =>
  fromIni({
    ...files,
    profile: "role",
    roleAssumer: () => Promise.try(nextKeys, { state, expiration }),
  });

const keysOf = (provider) =>
  pipe([1, 2, 3], map.series(pipe(provider, get("accessKeyId"))));

const caches = [
  { expiration: inMinutes(60), keys: ["ROLE1", "ROLE1", "ROLE1"] },
  { expiration: undefined, keys: ["ROLE1", "ROLE1", "ROLE1"] },
  { expiration: inMinutes(4), keys: ["ROLE1", "ROLE2", "ROLE3"] },
];

test("fromIni keeps the credentials until 5 minutes before they expire", () =>
  pipe(
    caches,
    forEach(({ keys, ...options }) =>
      pipe(options, counter, keysOf, expect(keys)),
    ),
  ));

// Rejects the first time, then returns the number of calls
const failsOnce = (state) => () =>
  pipe(
    state,
    tap((state) => (state.calls += 1)),
    get("calls"),
    when(eq(1), () => reject(new Error("first"))),
  );

test("loadConfig reads its value once, and tries again after an error", () =>
  pipe(
    { calls: 0 },
    all({ default: failsOnce }),
    loadConfig,
    (read) => tryCatch(read, get("message")),
    (read) => pipe([1, 2, 3], map.series(read)),
    expect(["first", 2, 2]),
  ));

const sessionName = (...[, { RoleSessionName }]) =>
  Promise.resolve({ accessKeyId: RoleSessionName, secretAccessKey: "s" });

test("a role without role_session_name gets a session name", () =>
  pipe(
    { ...files, profile: "unnamed", roleAssumer: sessionName },
    fromIni,
    applyTo(),
    get("accessKeyId"),
    callProp("replace", /\d+$/, "TIME"),
    expect("grucloud-TIME"),
  ));

const xml =
  "<GetCallerIdentityResponse><GetCallerIdentityResult><Account>1</Account></GetCallerIdentityResult></GetCallerIdentityResponse>";

const region = "eu-west-1";

const signedBy = (accessKeyId) =>
  pipe(
    get(["headers", "authorization"]),
    callProp("match", /Credential=(\w+)/),
    get(1),
    expect(accessKeyId),
  );

const answerRole = (...[, request]) =>
  pipe(request, signedBy("ROLE1"), () => new Response(xml));

const twoClients = pipe(
  (credentials) => ({ region, credentials, fetch: answerRole }),
  all([sts, sts]),
);

test("two clients share the credentials of one fromIni", () =>
  pipe(
    60,
    inMinutes,
    objOf("expiration"),
    counter,
    twoClients,
    map(applyTo("GetCallerIdentity")),
    pluck("Account"),
    expect(["1", "1"]),
  ));

const sdkResponse = () => ({
  response: {
    statusCode: 200,
    headers: {},
    body: Readable.from([Buffer.from(xml)]),
  },
});

const sdkClient = (options) =>
  new STSClient({
    region: loadConfig({ configFileSelector: get("region") }, options),
    credentials: fromIni(options),
    requestHandler: { handle: pipe(signedBy("STATIC"), sdkResponse) },
  });

const callerIdentity = new GetCallerIdentityCommand({});

test("fromIni and loadConfig work with a client of the AWS SDK", () =>
  pipe(
    { ...files, profile: "static" },
    sdkClient,
    callProp("send", callerIdentity),
    get("Account"),
    expect("1"),
  ));

const removeDirectory = (directory) => rm(directory, { recursive: true });

const RoleArn = "arn:aws:iam::123456789012:role/web";

const webConfig = ({ token }) => `[profile web]
region = ${region}
role_arn = ${RoleArn}
role_session_name = tests
web_identity_token_file = ${token}
`;

// A profile with a token file, in a temporary directory
const webProfile = (context) =>
  pipe(
    join(tmpdir(), "aws-credentials-"),
    mkdtemp,
    tap((directory) => context.after(() => removeDirectory(directory))),
    (directory) => ({
      token: join(directory, "token"),
      configFilepath: join(directory, "config"),
    }),
    // eslint-disable-next-line riocuru/prefer-curried-function -- writeFile of Node.js
    tap(({ token }) => writeFile(token, "a.b.c")),
    assign({ content: webConfig }),
    tap(({ configFilepath, content }) => writeFile(configFilepath, content)),
    ({ configFilepath }) => ({
      profile: "web",
      configFilepath,
      filepath: files.filepath,
    }),
  );

const sentParams = ({ RoleArn, RoleSessionName, WebIdentityToken }) =>
  Promise.resolve({
    accessKeyId: RoleArn,
    secretAccessKey: RoleSessionName,
    sessionToken: WebIdentityToken,
  });

test(
  "fromIni reads a web identity token as the AWS SDK does",
  pipe(
    webProfile,
    assign({ roleAssumerWithWebIdentity: () => sentParams }),
    (options) => [fromIni(options), sdk.fromIni(options)],
    map(applyTo()),
    map(pick(["accessKeyId", "secretAccessKey", "sessionToken"])),
    tap(
      pipe(
        first,
        expect({
          accessKeyId: RoleArn,
          secretAccessKey: "tests",
          sessionToken: "a.b.c",
        }),
      ),
    ),
    ([actual, expected]) => assert.deepEqual(actual, expected),
  ),
);

const webAnswer = (...[{ host }, { headers, body }]) =>
  pipe(
    body,
    (body) => new URLSearchParams(body),
    Object.fromEntries,
    (sent) => ({ host, signed: Object.hasOwn(headers, "authorization"), sent }),
    expect({
      host: "sts.eu-west-1.amazonaws.com",
      signed: false,
      sent: {
        Action: "AssumeRoleWithWebIdentity",
        Version: "2011-06-15",
        RoleArn,
        RoleSessionName: "tests",
        WebIdentityToken: "a.b.c",
      },
    }),
    () =>
      new Response(
        "<AssumeRoleWithWebIdentityResponse><AssumeRoleWithWebIdentityResult><Credentials><AccessKeyId>WEB</AccessKeyId><SecretAccessKey>s</SecretAccessKey></Credentials></AssumeRoleWithWebIdentityResult></AssumeRoleWithWebIdentityResponse>",
      ),
  );

test(
  "fromIni sends a web identity token to STS, unsigned",
  pipe(
    webProfile,
    assign({ clientConfig: () => ({ fetch: webAnswer }) }),
    fromIni,
    applyTo(),
    expect({ accessKeyId: "WEB", secretAccessKey: "s" }),
  ),
);
