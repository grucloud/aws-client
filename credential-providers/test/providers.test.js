import { files, setEnv } from "../../test/fakeAwsEnv.js";
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import {
  all,
  applyTo,
  assign,
  callProp,
  eq,
  filterOut,
  forEach,
  get,
  isPlainObject,
  isString,
  keys,
  map,
  noop,
  objOf,
  omit,
  pick,
  pipe,
  prepend,
  switchCase,
  tap,
  tryCatch,
  unless,
  when,
} from "riocuru";
import * as sdk from "@aws-sdk/credential-providers";
import * as own from "@grucloud/credential-providers";

// Each provider does what the one of the AWS SDK does: same options, same variables, same
// client which calls it => same requests, and same credentials or error.

const home = join(tmpdir(), `credential-providers-all-${process.pid}`);

const cache = join(home, ".aws", "sso", "cache");

const FILES = {
  HOME: home,
  AWS_CONFIG_FILE: files.configFilepath,
  AWS_SHARED_CREDENTIALS_FILE: files.filepath,
};

// homedir() reads the variables of the process, not another process.env.
setEnv(FILES);

const tokenFile = join(home, "token");

const START_URL = "https://code.awsapps.com/start";

const hash = (text) => createHash("sha1").update(text).digest("hex");

const ssoToken = {
  accessToken: "SSO",
  expiresAt: new Date(Date.now() + 3600e3),
};

const write = ([file, text]) => writeFile(file, text);

test.before(() =>
  pipe(
    cache,
    (cache) => mkdir(cache, { recursive: true }),
    () => [
      [tokenFile, "a.b.c"],
      [join(cache, hash(START_URL) + ".json"), JSON.stringify(ssoToken)],
    ],
    forEach(write),
  ),
);

test.after(() => rm(home, { recursive: true }));

const stsAnswer = (action) =>
  `<${action}Response><${action}Result><Credentials><AccessKeyId>ROLE</AccessKeyId><SecretAccessKey>s</SecretAccessKey><SessionToken>t</SessionToken><Expiration>2099-01-01T00:00:00Z</Expiration></Credentials><AssumedRoleUser><Arn>arn:aws:sts::123456789012:assumed-role/dev/tests</Arn></AssumedRoleUser></${action}Result></${action}Response>`;

const ANSWERS = {
  AssumeRole: stsAnswer("AssumeRole"),
  AssumeRoleWithWebIdentity: stsAnswer("AssumeRoleWithWebIdentity"),
  "AWSCognitoIdentityService.GetId": JSON.stringify({ IdentityId: "us:1" }),
  "AWSCognitoIdentityService.GetCredentialsForIdentity": JSON.stringify({
    IdentityId: "us:1",
    Credentials: {
      AccessKeyId: "COGNITO",
      SecretKey: "s",
      SessionToken: "t",
      Expiration: 4070908800,
    },
  }),
  sso: JSON.stringify({
    roleCredentials: {
      accessKeyId: "SSO",
      secretAccessKey: "s",
      sessionToken: "t",
      expiration: 4070908800000,
    },
  }),
};

const queryOf = (body) => Object.fromEntries(new URLSearchParams(body));

const actionOf = ({ headers, body }) =>
  headers["x-amz-target"] ?? queryOf(body).Action ?? "sso";

// The key and the scope of the signature, without its date
const scopeOf = pipe(
  get("headers.authorization"),
  when(
    Boolean,
    callProp("replace", /^.*Credential=(\w+)\/\d+\/([^,]+).*$/, "$1 $2"),
  ),
);

const isJson = callProp("startsWith", "{");

const summary = all({
  host: get("hostname"),
  path: get("path"),
  query: ({ query }) => ({ ...query }),
  action: actionOf,
  scope: scopeOf,
  token: get(["headers", "x-amz-security-token"]),
  bearer: get(["headers", "x-amz-sso_bearer_token"]),
  body: pipe(
    get("body"),
    when(Boolean, pipe(String, switchCase(isJson, JSON.parse, queryOf))),
  ),
});

const respond = ({ status = 200, body }) => ({
  response: {
    statusCode: status,
    headers: {},
    body: Readable.from([Buffer.from(body)]),
  },
});

const addTo = (list) => (value) => list.push(value);

// The requestHandler of the options, or the one of the client which calls the provider
const handlerOf = ({ requests, answers, name }) => ({
  handle: pipe(
    summary,
    assign({ handler: () => name }),
    tap(addTo(requests)),
    ({ action }) => pipe({ ...ANSWERS, ...answers }, get([action])),
    unless(isPlainObject, objOf("body")),
    respond,
  ),
});

const withoutUndefined = pipe(
  Object.entries,
  filterOut(eq(get(1), undefined)),
  Object.fromEntries,
);

const KEYS = {
  AWS_ACCESS_KEY_ID: "ENVIRONMENT",
  AWS_SECRET_ACCESS_KEY: "secret",
  AWS_SESSION_TOKEN: "session",
};

const initial = pipe(process, get("env"), omit(keys(KEYS)));

const useEnv = (variables) => {
  process.env = { ...initial, ...FILES, ...variables };
};

const addHandler = switchCase(
  get("config"),
  ({ config, ...context }) => ({
    ...config,
    requestHandler: handlerOf(context),
  }),
  undefined,
);

const clientConfig = ({ config, requests, answers }) =>
  addHandler({ config, requests, answers, name: "own" });

const callerClientConfig = ({ caller, requests, answers }) =>
  addHandler({ config: caller, requests, answers, name: "caller" });

const load = tryCatch(
  pipe(
    assign({
      clientConfig,
      properties: pipe(all({ callerClientConfig }), withoutUndefined),
    }),
    ({ library, provider, options, clientConfig, properties }) =>
      pipe(
        { ...options, clientConfig },
        withoutUndefined,
        library[provider],
        applyTo(properties),
      ),
    omit(["$source"]),
    withoutUndefined,
  ),
  pick(["name", "message", "tryNextLink"]),
);

// The time of the names of session is not compared.
const withoutTime = pipe(
  JSON.stringify,
  callProp("replaceAll", /(aws-sdk-js(-session)?|grucloud)-\d{13}/g, "TIME"),
  JSON.parse,
);

const run =
  ({ env = KEYS, ...options }) =>
  (library) =>
    pipe(
      { ...options, library, requests: [] },
      tap(() => useEnv(env)),
      assign({ result: load }),
      pick(["result", "requests"]),
      withoutTime,
    );

const check = ({ actual, expected }) =>
  pipe(
    expected,
    Object.entries,
    forEach(([path, value]) =>
      pipe(
        actual,
        get(path),
        switchCase(
          () => isString(value),
          (text) => assert.equal(text, value),
          (text) => assert.match(text, value),
        ),
      ),
    ),
  );

const compare = ({ expected, ...options }) =>
  pipe(
    [own, sdk],
    map.series(run(options)),
    tap(([actual, official]) => assert.deepEqual(actual, official)),
    ([actual]) => ({ actual, expected }),
    check,
  );

const RoleArn = "arn:aws:iam::123456789012:role/dev";

const ssoOptions = {
  ssoStartUrl: START_URL,
  ssoAccountId: "123456789012",
  ssoRegion: "eu-west-1",
  ssoRoleName: "admin",
};

const token = {
  roleArn: RoleArn,
  roleSessionName: "me",
  webIdentityToken: "a.b.c",
};

const params = { RoleArn, RoleSessionName: "me" };

const keysOf = (accessKeyId) => ({ accessKeyId, secretAccessKey: "s" });

const CLIENT_KEYS = keysOf("CLIENT");

// The AWS SDK needs a promise.
const later = (value) => Promise.resolve(value);

const giveToken = () => pipe("b", later);

const giveClientKeys = () => pipe(CLIENT_KEYS, later);

const region = () => later("ap-south-1");

const HOST = "requests.0.host";

const SCOPE = "requests.0.scope";

const HANDLER = "requests.0.handler";

const KEY = "result.accessKeyId";

const MESSAGE = "result.message";

const pool = { identityPoolId: "us:pool" };

const facebook = { "graph.facebook.com": "a" };

const west = { region: "us-west-2" };

// config: the clientConfig of the options. caller: the configuration of the client.
const CASES = {
  "fromEnv: the keys": {
    provider: "fromEnv",
    expected: { [KEY]: "ENVIRONMENT" },
  },
  "fromEnv: all the variables": {
    provider: "fromEnv",
    options: {},
    env: {
      ...KEYS,
      AWS_CREDENTIAL_EXPIRATION: "2099-01-01T00:00:00Z",
      AWS_CREDENTIAL_SCOPE: "us-west-2",
      AWS_ACCOUNT_ID: "123456789012",
    },
    expected: { "result.expiration": "2099-01-01T00:00:00.000Z" },
  },
  "fromEnv: empty variables": {
    provider: "fromEnv",
    env: { ...KEYS, AWS_SESSION_TOKEN: "", AWS_CREDENTIAL_EXPIRATION: "" },
    expected: { [KEY]: "ENVIRONMENT" },
  },
  "fromEnv: no key": {
    provider: "fromEnv",
    env: {},
    expected: { [MESSAGE]: /^Unable to find environment variable credentials/ },
  },
  "fromProcess: a profile": {
    provider: "fromProcess",
    options: { profile: "process" },
    expected: { [KEY]: "PROCESS" },
  },
  "fromProcess: the profile of the client": {
    provider: "fromProcess",
    caller: { profile: "process-scoped" },
    expected: { [KEY]: "SCOPED" },
  },
  "fromProcess: a wrong version": {
    provider: "fromProcess",
    options: { profile: "process-version" },
    expected: { [MESSAGE]: /did not return Version 1/ },
  },
  "fromProcess: another profile": {
    provider: "fromProcess",
    options: { profile: "static" },
    expected: { [MESSAGE]: /did not contain credential_process/ },
  },
  "fromProcess: no profile": {
    provider: "fromProcess",
    options: { profile: "nowhere" },
    expected: { [MESSAGE]: /could not be found/ },
  },
  "fromSSO: the options": {
    provider: "fromSSO",
    options: ssoOptions,
    config: {},
    expected: { [KEY]: "SSO", "requests.0.bearer": "SSO" },
  },
  "fromSSO: the region of clientConfig": {
    provider: "fromSSO",
    options: ssoOptions,
    config: { region: "eu-west-3" },
    expected: { [HOST]: "portal.sso.eu-west-3.amazonaws.com" },
  },
  "fromSSO: an option is missing": {
    provider: "fromSSO",
    options: { ...ssoOptions, ssoRoleName: undefined },
    expected: { [MESSAGE]: /^Incomplete configuration/ },
  },
  "fromSSO: another profile": {
    provider: "fromSSO",
    options: { profile: "static" },
    expected: { [MESSAGE]: /is not configured with SSO/ },
  },
  "fromSSO: the profile of the client": {
    provider: "fromSSO",
    caller: { profile: "nowhere" },
    expected: { [MESSAGE]: /Profile nowhere was not found/ },
  },
  "fromWebToken: all the options": {
    provider: "fromWebToken",
    options: {
      ...token,
      providerId: "www.amazon.com",
      policyArns: [{ arn: "arn:aws:iam::aws:policy/ReadOnlyAccess" }],
      policy: "{}",
      durationSeconds: 900,
    },
    config: {},
    expected: { "requests.0.body.DurationSeconds": "900" },
  },
  "fromWebToken: no name of session": {
    provider: "fromWebToken",
    options: { ...token, roleSessionName: undefined },
    config: {},
    expected: { "requests.0.body.RoleSessionName": "TIME" },
  },
  "fromWebToken: the client gives the region and the requestHandler": {
    provider: "fromWebToken",
    options: token,
    caller: { region },
    expected: {
      [HOST]: "sts.ap-south-1.amazonaws.com",
      [HANDLER]: "caller",
    },
  },
  "fromWebToken: roleAssumerWithWebIdentity": {
    provider: "fromWebToken",
    options: {
      ...token,
      roleAssumerWithWebIdentity: pipe(get("WebIdentityToken"), keysOf, later),
    },
    expected: { [KEY]: "a.b.c" },
  },
  "fromTokenFile: the options": {
    provider: "fromTokenFile",
    options: { ...token, webIdentityTokenFile: tokenFile },
    config: {},
    env: { ...KEYS, AWS_REGION: "eu-west-2" },
    expected: { [HOST]: "sts.eu-west-2.amazonaws.com" },
  },
  "fromTokenFile: the variables": {
    provider: "fromTokenFile",
    config: {},
    env: {
      AWS_WEB_IDENTITY_TOKEN_FILE: tokenFile,
      AWS_ROLE_ARN: RoleArn,
      AWS_ROLE_SESSION_NAME: "pod",
    },
    expected: { "requests.0.body.RoleSessionName": "pod" },
  },
  "fromTokenFile: no variable": {
    provider: "fromTokenFile",
    expected: { [MESSAGE]: /^Web identity configuration not specified$/ },
  },
  "fromTemporaryCredentials: the default credentials": {
    provider: "fromTemporaryCredentials",
    options: { params },
    config: {},
    expected: { [SCOPE]: "ENVIRONMENT us-east-1/sts/aws4_request" },
  },
  "fromTemporaryCredentials: masterCredentials": {
    provider: "fromTemporaryCredentials",
    options: {
      masterCredentials: keysOf("MASTER"),
      params: { ...params, DurationSeconds: 900, ExternalId: "e" },
    },
    config: { region: "eu-west-1", credentials: keysOf("CLIENT") },
    expected: { [SCOPE]: "MASTER eu-west-1/sts/aws4_request" },
  },
  "fromTemporaryCredentials: the credentials of clientConfig": {
    provider: "fromTemporaryCredentials",
    options: { params },
    config: { credentials: giveClientKeys },
    env: { AWS_REGION: "eu-west-2" },
    expected: { [SCOPE]: "CLIENT eu-west-2/sts/aws4_request" },
  },
  "fromTemporaryCredentials: the region of the client, not its credentials": {
    provider: "fromTemporaryCredentials",
    options: { params: { RoleArn } },
    caller: {
      region: "ap-south-1",
      credentials: noop,
    },
    expected: {
      [SCOPE]: "ENVIRONMENT ap-south-1/sts/aws4_request",
      [HANDLER]: "caller",
    },
  },
  "fromTemporaryCredentials: the region of the profile of the client": {
    provider: "fromTemporaryCredentials",
    options: { params },
    caller: { profile: "both" },
    expected: { [HOST]: "sts.ap-south-1.amazonaws.com" },
  },
  "fromTemporaryCredentials: MFA": {
    provider: "fromTemporaryCredentials",
    options: {
      params: { ...params, SerialNumber: "serial" },
      mfaCodeProvider: pipe(prepend("code of "), later),
    },
    config: {},
    expected: { "requests.0.body.TokenCode": "code of serial" },
  },
  "fromTemporaryCredentials: MFA without code": {
    provider: "fromTemporaryCredentials",
    options: { params: { ...params, SerialNumber: "serial" } },
    expected: { [MESSAGE]: /no MFA code callback/ },
  },
  "fromTemporaryCredentials: AccessDenied": {
    provider: "fromTemporaryCredentials",
    options: { params },
    config: {},
    answers: {
      AssumeRole: {
        status: 403,
        body: "<ErrorResponse><Error><Code>AccessDenied</Code><Message>no</Message></Error></ErrorResponse>",
      },
    },
    expected: { "result.name": "AccessDenied" },
  },
  "fromTemporaryCredentials: AWS_ENDPOINT_URL_STS": {
    provider: "fromTemporaryCredentials",
    options: { params },
    config: {},
    env: { ...KEYS, AWS_ENDPOINT_URL_STS: "https://sts.example.com" },
    expected: { [HOST]: "sts.example.com" },
  },
  "fromIni: a role without region has the one of the client": {
    provider: "fromIni",
    options: { profile: "self" },
    caller: { region },
    expected: {
      [HOST]: "sts.ap-south-1.amazonaws.com",
      [HANDLER]: "caller",
    },
  },
  "fromIni: the region of the profile wins over the one of the client": {
    provider: "fromIni",
    options: { profile: "role" },
    caller: { region },
    expected: { [HOST]: "sts.eu-central-1.amazonaws.com" },
  },
  "fromIni: clientConfig wins over the client": {
    provider: "fromIni",
    options: { profile: "self" },
    config: { region: "eu-west-1" },
    caller: { region },
    expected: { [HOST]: "sts.eu-west-1.amazonaws.com", [HANDLER]: "own" },
  },
  "fromIni: the profile of the client": {
    provider: "fromIni",
    caller: { profile: "static" },
    expected: { [KEY]: "STATIC" },
  },
  "fromIni: its own profile wins": {
    provider: "fromIni",
    options: { profile: "both" },
    caller: { profile: "static" },
    expected: { [KEY]: "CREDENTIALS" },
  },
  "fromNodeProviderChain: the keys win over the profile of the client": {
    provider: "fromNodeProviderChain",
    caller: { profile: "static" },
    expected: { [KEY]: "ENVIRONMENT" },
  },
  "fromNodeProviderChain: the profile of the client": {
    provider: "fromNodeProviderChain",
    caller: { profile: "static" },
    env: {},
    expected: { [KEY]: "STATIC" },
  },
  "fromCognitoIdentity: an identity": {
    provider: "fromCognitoIdentity",
    options: {
      identityId: "us:1",
      customRoleArn: RoleArn,
      logins: { ...facebook, other: giveToken },
    },
    config: west,
    expected: {
      "result.identityId": "us:1",
      [HOST]: "cognito-identity.us-west-2.amazonaws.com",
      "requests.0.body.Logins.other": "b",
    },
  },
  "fromCognitoIdentity: the region of the client": {
    provider: "fromCognitoIdentity",
    options: { identityId: "us:1" },
    config: {},
    caller: { region },
    expected: { [HOST]: "cognito-identity.ap-south-1.amazonaws.com" },
  },
  ...pipe(
    {
      "no credentials": { body: {}, message: /contained no credentials/ },
      "no key": {
        body: { Credentials: { SecretKey: "s" } },
        message: /contained no access key ID/,
      },
      "no secret": {
        body: { Credentials: { AccessKeyId: "A" } },
        message: /contained no secret key/,
      },
    },
    Object.entries,
    map(([name, { body, message }]) => [
      "fromCognitoIdentity: " + name,
      {
        provider: "fromCognitoIdentity",
        options: { identityId: "us:1" },
        config: west,
        answers: {
          "AWSCognitoIdentityService.GetCredentialsForIdentity":
            JSON.stringify(body),
        },
        expected: { [MESSAGE]: message },
      },
    ]),
    Object.fromEntries,
  ),
  "fromCognitoIdentityPool: a pool": {
    provider: "fromCognitoIdentityPool",
    options: { ...pool, accountId: "123456789012" },
    config: west,
    expected: {
      "requests.0.action": /GetId$/,
      "requests.1.action": /GetCredentialsForIdentity$/,
    },
  },
  "fromCognitoIdentityPool: the identity is kept in the process": {
    provider: "fromCognitoIdentityPool",
    options: pool,
    config: west,
    expected: { "requests.0.action": /GetCredentialsForIdentity$/ },
  },
  "fromCognitoIdentityPool: logins without userIdentifier are not kept": {
    provider: "fromCognitoIdentityPool",
    options: { ...pool, logins: facebook },
    config: west,
    expected: { "requests.0.action": /GetId$/ },
  },
  "fromCognitoIdentityPool: another user is another identity": {
    provider: "fromCognitoIdentityPool",
    options: { ...pool, logins: facebook, userIdentifier: "me" },
    config: west,
    expected: { "requests.0.action": /GetId$/ },
  },
  "fromCognitoIdentityPool: no identity": {
    provider: "fromCognitoIdentityPool",
    options: { identityPoolId: "us:other" },
    config: west,
    answers: { "AWSCognitoIdentityService.GetId": "{}" },
    expected: { [MESSAGE]: /contained no identity ID/ },
  },
  "fromCognitoIdentityPool: NotAuthorizedException": {
    provider: "fromCognitoIdentityPool",
    options: { identityPoolId: "us:other" },
    config: west,
    answers: {
      "AWSCognitoIdentityService.GetId": {
        status: 400,
        body: '{"__type":"NotAuthorizedException","message":"no"}',
      },
    },
    expected: { "result.name": "NotAuthorizedException" },
  },
  // The identity of the first case: it is forgotten, for the next case.
  "fromCognitoIdentityPool: the kept identity is refused": {
    provider: "fromCognitoIdentityPool",
    options: pool,
    config: west,
    answers: {
      "AWSCognitoIdentityService.GetCredentialsForIdentity": {
        status: 400,
        body: '{"__type":"ResourceNotFoundException","message":"no"}',
      },
    },
    expected: { "result.name": "ResourceNotFoundException" },
  },
  "fromCognitoIdentityPool: the identity is created again": {
    provider: "fromCognitoIdentityPool",
    options: pool,
    config: west,
    expected: { "requests.0.action": /GetId$/ },
  },
};

test("each provider does what the one of the AWS SDK does", (context) =>
  pipe(
    CASES,
    Object.entries,
    map.series(([name, options]) => context.test(name, () => compare(options))),
  ));

const refuses = ({ provider, options }) =>
  assert.rejects(own[provider](options), {
    name: "CredentialsProviderError",
    message: /is not supported by @grucloud\/credential-providers/,
  });

test("an answer of STS without credentials is an error", () =>
  pipe(
    {
      requests: [],
      answers: {
        AssumeRoleWithWebIdentity: "<AssumeRoleWithWebIdentityResponse/>",
      },
    },
    handlerOf,
    (requestHandler) => ({ ...token, clientConfig: { requestHandler } }),
    own.fromWebToken,
    (provider) =>
      assert.rejects(provider, {
        message: `Invalid response from STS.assumeRoleWithWebIdentity call with role ${RoleArn}`,
      }),
  ));

test("the clients of the AWS SDK are refused, with a clear error", () =>
  pipe(
    [
      { provider: "fromSSO", options: { ssoClient: {} } },
      { provider: "fromCognitoIdentity", options: { client: {} } },
      { provider: "fromCognitoIdentityPool", options: { ...pool, client: {} } },
    ],
    forEach(refuses),
  ));
