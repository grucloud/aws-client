import {
  pipe,
  all,
  and,
  assign,
  eq,
  get,
  isIn,
  not,
  or,
  switchCase,
} from "riocuru";
import {
  findProfile,
  loadFiles,
  profileName,
} from "@grucloud/node-config-provider/profiles.js";
import { fail, failLast, failMissing } from "./fail.js";
import { keepByProfile } from "./keep.js";
import {
  fromRoleOfProfile,
  fromEnvironment,
  fromProcess,
  fromStatic,
  fromWebIdentity,
} from "./sources.js";
import { fromContainer, fromInstance } from "./remote.js";
import { fromSso, isSso } from "./sso.js";

const has = (setting) => get(["profile", setting]);

const isStatic = and(has("aws_access_key_id"), has("aws_secret_access_key"));

const isNested = get("visited.length");

const isRole = and(
  has("role_arn"),
  or(
    and(has("source_profile"), not(has("credential_source"))),
    and(has("credential_source"), not(has("source_profile"))),
  ),
);

const unsupported = (what) =>
  failLast(
    ({ name }) =>
      `Profile ${name} uses ${what}, which @grucloud/credential-providers does not support. Use fromIni of @aws-sdk/credential-providers.`,
  );

const fromCredentialSource = switchCase(
  eq(has("credential_source"), "Environment"),
  fromEnvironment,
  eq(has("credential_source"), "EcsContainer"),
  pipe(get("options"), fromContainer),
  eq(has("credential_source"), "Ec2InstanceMetadata"),
  pipe(get("options"), fromInstance),
  fail(
    ({ name, profile }) =>
      `Profile ${name} has an unknown credential_source: ${profile.credential_source}.`,
  ),
);

const toSource = ({ files, options, region, settings, visited, profile }) =>
  pipe(profile, get("source_profile"), (name) => ({
    name,
    files,
    options,
    region,
    settings,
    visited: [...visited, name],
  }));

// eslint-disable-next-line riocuru/no-nested-call-arrow -- resolve is defined below: a source is resolved like a profile.
const fromSourceProfile = (context) => resolve(toSource(context));

const isCycle = ({ visited, profile }) =>
  pipe(profile, get("source_profile"), isIn(visited));

const cycle = fail(
  ({ visited, options }) =>
    `Detected a cycle attempting to resolve credentials for profile ${profileName(options)}. Profiles visited: ${visited.join(", ")}`,
);

const fromRole = pipe(
  assign({
    credentials: switchCase(
      isCycle,
      cycle,
      has("source_profile"),
      fromSourceProfile,
      fromCredentialSource,
    ),
  }),
  fromRoleOfProfile,
);

const describeUnknown = ({ name }) =>
  `Could not resolve credentials using profile: [${name}] in configuration/credentials file(s).`;

// The profile does not exist, or has no credentials.
const unknown = switchCase(
  isNested,
  fail(describeUnknown),
  failMissing(describeUnknown),
);

// In the order of the AWS SDK
const resolve = pipe(
  assign({ profile: ({ files, name }) => findProfile(files)(name) }),
  // As in the AWS SDK, the first profile gives the region of all the roles.
  assign({
    region: switchCase(isNested, get("region"), get("profile.region")),
    settings: switchCase(isNested, get("settings"), get("profile")),
  }),
  switchCase(
    not(get("profile")),
    unknown,
    and(isNested, isStatic),
    fromStatic,
    and(isNested, has("credential_source"), not(has("role_arn"))),
    fromCredentialSource,
    isRole,
    fromRole,
    isStatic,
    fromStatic,
    and(has("web_identity_token_file"), has("role_arn")),
    fromWebIdentity,
    has("credential_process"),
    fromProcess,
    isSso,
    fromSso,
    has("login_session"),
    unsupported("aws login"),
    unknown,
  ),
);

export const loadProfile = (options) =>
  pipe(
    options,
    all({
      files: loadFiles,
      name: profileName,
      options: () => options,
      visited: () => [],
    }),
    resolve,
  );

// Like fromIni of @aws-sdk/credential-providers: a function which returns the
// credentials of a profile. They are kept until shortly before they expire.
export const fromIni = keepByProfile(loadProfile);
