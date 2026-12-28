import { exec } from "node:child_process";
import { promisify } from "node:util";
import {
  pipe,
  all,
  and,
  assign,
  callProp,
  eq,
  filterOut,
  find,
  get,
  identity,
  lt,
  not,
  or,
  switchCase,
  tryCatch,
  when,
} from "riocuru";
import {
  sts,
  AssumeRole,
  AssumeRoleWithWebIdentity,
} from "@grucloud/aws-client-sts";
import { endpointSettings } from "./endpointSettings.js";
import { fail } from "./fail.js";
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
  }),
  compact,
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

const regionOf = pipe(
  all([
    get("options.clientConfig.region"),
    get("region"),
    () => process.env.AWS_REGION,
    () => "us-east-1",
  ]),
  find(Boolean),
);

const createSts = pipe(
  assign({ region: regionOf, endpoint: endpointSettings }),
  ({ options, region, credentials, endpoint }) => ({
    ...options.clientConfig,
    ...endpoint,
    region,
    credentials,
  }),
  sts,
);

const callSts = (action) =>
  pipe(
    assign({ send: createSts }),
    ({ send, params }) => send(action, params),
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

const sessionName = ({ profile }) =>
  profile.role_session_name ?? "grucloud-" + Date.now();

export const fromWebIdentity = pipe(
  assign({
    params: all({
      RoleArn: get("profile.role_arn"),
      RoleSessionName: sessionName,
      WebIdentityToken: pipe(get("profile.web_identity_token_file"), readToken),
    }),
  }),
  switchCase(
    get("options.roleAssumerWithWebIdentity"),
    ({ options, params }) => options.roleAssumerWithWebIdentity(params),
    callSts(AssumeRoleWithWebIdentity),
  ),
);

const mfaCode = switchCase(
  not(get("profile.mfa_serial")),
  undefined,
  not(get("options.mfaCodeProvider")),
  fail(
    ({ name }) =>
      `Profile ${name} requires multi-factor authentication, but no MFA code callback was provided.`,
  ),
  ({ options, profile }) => options.mfaCodeProvider(profile.mfa_serial),
);

// Also gets the credentials of the source
export const assumeRole = pipe(
  assign({
    params: all({
      RoleArn: get("profile.role_arn"),
      RoleSessionName: sessionName,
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
    callSts(AssumeRole),
  ),
);
