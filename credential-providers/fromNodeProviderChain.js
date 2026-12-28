import {
  pipe,
  all,
  and,
  get,
  identity,
  not,
  or,
  reject,
  switchCase,
  tryCatch,
} from "riocuru";
import { fail, isMissing } from "./fail.js";
import { env } from "./firstOf.js";
import { keepByProfile } from "./keep.js";
import { loadProfile } from "./fromIni.js";
import { fromContainer, fromInstance, hasContainer } from "./remote.js";
import { fromEnvironment, fromWebIdentity } from "./sources.js";

const hasKeys = and(
  // The profile of the calling client does not count, as in the AWS SDK.
  not(or(get("ownProfile"), env("AWS_PROFILE"))),
  env("AWS_ACCESS_KEY_ID"),
  env("AWS_SECRET_ACCESS_KEY"),
);

const hasWebIdentity = and(
  env("AWS_WEB_IDENTITY_TOKEN_FILE"),
  env("AWS_ROLE_ARN"),
);

// The variables of a pod of EKS, instead of a profile
const webIdentity = pipe(
  all({
    options: identity,
    profile: all({
      role_arn: env("AWS_ROLE_ARN"),
      role_session_name: env("AWS_ROLE_SESSION_NAME"),
      web_identity_token_file: env("AWS_WEB_IDENTITY_TOKEN_FILE"),
    }),
  }),
  fromWebIdentity,
);

const instance = tryCatch(
  fromInstance,
  fail(
    ({ message }) =>
      `Could not load credentials: no variables, no profile, no role of a container, and no EC2 instance. ${message}`,
  ),
);

const withoutProfile = switchCase(
  hasWebIdentity,
  webIdentity,
  hasContainer,
  fromContainer,
  instance,
);

// A profile which exists but fails is an error: another identity would be a surprise.
const load = switchCase(
  hasKeys,
  fromEnvironment,
  tryCatch(
    loadProfile,
    switchCase(isMissing, (...[, options]) => withoutProfile(options), reject),
  ),
);

// Like fromNodeProviderChain of @aws-sdk/credential-providers: the credentials of the first source found.
export const fromNodeProviderChain = keepByProfile(load);
