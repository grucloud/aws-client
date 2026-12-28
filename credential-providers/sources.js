import { exec } from "node:child_process";
import { promisify } from "node:util";
import {
  pipe,
  all,
  and,
  applyTo,
  assign,
  callProp,
  eq,
  filter,
  filterOut,
  find,
  get,
  identity,
  isFunction,
  lt,
  not,
  or,
  pick,
  switchCase,
  tryCatch,
  when,
} from "riocuru";
import { endpointSettings } from "./endpointSettings.js";
import { fail, failLast } from "./fail.js";
import { env, firstOf } from "./firstOf.js";
import { readToken } from "./tokenFile.js";

// Every source gets { name, profile, region, options }.

const run = promisify(exec);

const compact = pipe(
  Object.entries,
  filterOut(eq(get(1), undefined)),
  Object.fromEntries,
);

const toDate = when(Boolean, (value) => new Date(value));

export const fromStatic = pipe(
  get("profile"),
  all({
    accessKeyId: get("aws_access_key_id"),
    secretAccessKey: get("aws_secret_access_key"),
    sessionToken: get("aws_session_token"),
    accountId: get("aws_account_id"),
    credentialScope: get("aws_credential_scope"),
  }),
  compact,
);

export const fromEnvironment = pipe(
  () => process.env,
  all({
    accessKeyId: get("AWS_ACCESS_KEY_ID"),
    secretAccessKey: get("AWS_SECRET_ACCESS_KEY"),
    sessionToken: get("AWS_SESSION_TOKEN"),
    accountId: get("AWS_ACCOUNT_ID"),
    credentialScope: get("AWS_CREDENTIAL_SCOPE"),
    expiration: pipe(get("AWS_CREDENTIAL_EXPIRATION"), toDate),
  }),
  // An empty variable is not set.
  Object.entries,
  filter(get(1)),
  Object.fromEntries,
  switchCase(
    and(get("accessKeyId"), get("secretAccessKey")),
    identity,
    fail(() => "Unable to find environment variable credentials."),
  ),
);

const failProcess = (reason) =>
  fail(({ name }) => `Profile ${name} credential_process ${reason}`);

const isExpired = and(
  get("output.Expiration"),
  lt(pipe(get("output.Expiration"), toDate), () => new Date()),
);

// The errors do not show the command or its result, which can hold secrets.
export const fromProcess = pipe(
  assign({
    stdout: tryCatch(
      pipe(get("profile.credential_process"), run, get("stdout")),
      ({ stderr = "" }, context) =>
        failProcess("failed: " + stderr.trim())(context),
    ),
  }),
  assign({
    output: tryCatch(pipe(get("stdout"), JSON.parse), (error, context) =>
      failProcess("returned invalid JSON.")(context),
    ),
  }),
  switchCase(
    not(eq(get("output.Version"), 1)),
    failProcess("did not return Version 1."),
    or(not(get("output.AccessKeyId")), not(get("output.SecretAccessKey"))),
    failProcess("returned invalid credentials."),
    isExpired,
    failProcess("returned expired credentials."),
    all({
      accessKeyId: get("output.AccessKeyId"),
      secretAccessKey: get("output.SecretAccessKey"),
      sessionToken: get("output.SessionToken"),
      expiration: pipe(get("output.Expiration"), toDate),
      accountId: ({ output, profile }) =>
        output.AccountId ?? profile.aws_account_id,
      credentialScope: get("output.CredentialScope"),
    }),
  ),
  compact,
);

const valueOf = (path) => pipe(get(path), when(isFunction, applyTo()));

const ownRegion = valueOf("options.clientConfig.region");

const callerRegion = valueOf("options.callerClientConfig.region");

// In the order of the AWS SDK: the region of a profile is before the one of the client
// for its role, and the last one for a token, or a role given in the code.
const regionOfRole = firstOf([
  ownRegion,
  get("region"),
  callerRegion,
  env("AWS_REGION"),
  () => "us-east-1",
]);

const regionOfCode = firstOf([
  ownRegion,
  callerRegion,
  env("AWS_REGION"),
  get("region"),
  () => "us-east-1",
]);

const isHttp2 = eq(get("requestHandler.metadata.handlerProtocol"), "h2");

const canSend = or(and(get("requestHandler"), not(isHttp2)), get("fetch"));

// The one of clientConfig, or of the client. STS has no HTTP/2.
const transportOf = pipe(
  all([get("options.clientConfig", {}), get("options.callerClientConfig", {})]),
  find(canSend),
  switchCase(Boolean, pick(["requestHandler", "fetch"]), {}),
);

// Loaded when it is used: the v3 clients load this package.
const createSts = pipe(
  assign({
    library: () => import("@grucloud/aws-client-sts/v3"),
    endpoint: endpointSettings,
    transport: transportOf,
  }),
  ({ library, options, region, credentials, endpoint, transport }) =>
    new library.STS({
      profile: options.callerClientConfig?.profile,
      ...options.clientConfig,
      ...endpoint,
      requestHandler: undefined,
      ...transport,
      region,
      credentials,
    }),
);

const isInvalid = or(
  not(get("answer.Credentials.AccessKeyId")),
  not(get("answer.Credentials.SecretAccessKey")),
);

// Gets { options, settings, region, credentials, params }
const callSts = (method) =>
  pipe(
    assign({ client: createSts }),
    assign({ answer: ({ client, params }) => client[method](params) }),
    when(
      isInvalid,
      failLast(
        ({ params }) =>
          `Invalid response from STS.${method} call with role ${params.RoleArn}`,
      ),
    ),
    get("answer"),
    all({
      accessKeyId: get("Credentials.AccessKeyId"),
      secretAccessKey: get("Credentials.SecretAccessKey"),
      sessionToken: get("Credentials.SessionToken"),
      expiration: get("Credentials.Expiration"),
      accountId: pipe(
        get("AssumedRoleUser.Arn", ""),
        callProp("split", ":"),
        get(4),
      ),
    }),
    compact,
  );

export const sessionName = (name) => name ?? "grucloud-" + Date.now();

const assumeRole = pipe(
  assign({ region: regionOfRole }),
  callSts("assumeRole"),
);

export const assumeRoleOfCode = pipe(
  assign({ region: regionOfCode }),
  callSts("assumeRole"),
);

export const assumeRoleWithToken = switchCase(
  get("options.roleAssumerWithWebIdentity"),
  ({ options, params }) => options.roleAssumerWithWebIdentity(params),
  pipe(assign({ region: regionOfCode }), callSts("assumeRoleWithWebIdentity")),
);

const nameOfProfile = pipe(get("profile.role_session_name"), sessionName);

export const fromWebIdentity = pipe(
  assign({
    params: all({
      RoleArn: get("profile.role_arn"),
      RoleSessionName: nameOfProfile,
      WebIdentityToken: pipe(get("profile.web_identity_token_file"), readToken),
    }),
  }),
  assumeRoleWithToken,
);

const mfaCode = switchCase(
  not(get("profile.mfa_serial")),
  undefined,
  not(get("options.mfaCodeProvider")),
  failLast(
    ({ name }) =>
      `Profile ${name} requires multi-factor authentication, but no MFA code callback was provided.`,
  ),
  ({ options, profile }) => options.mfaCodeProvider(profile.mfa_serial),
);

// Also gets the credentials of the source
export const fromRoleOfProfile = pipe(
  assign({
    params: all({
      RoleArn: get("profile.role_arn"),
      RoleSessionName: nameOfProfile,
      ExternalId: get("profile.external_id"),
      DurationSeconds: pipe(get("profile.duration_seconds", 3600), Number),
      SerialNumber: get("profile.mfa_serial"),
      TokenCode: mfaCode,
    }),
  }),
  switchCase(
    get("options.roleAssumer"),
    ({ options, credentials, params }) =>
      options.roleAssumer(credentials, params),
    assumeRole,
  ),
);
