import {
  all,
  assign,
  get,
  identity,
  not,
  or,
  pipe,
  switchCase,
  when,
} from "riocuru";
import { fail, failLast } from "./fail.js";
import { keepByProfile } from "./keep.js";
import { loadProfile } from "./loadProfile.js";
import { exchangeToken, fromSso, isSso } from "./sso.js";

const fromProfile = pipe(
  loadProfile,
  assign({ settings: get("profile") }),
  switchCase(
    not(get("profile")),
    fail(({ name }) => `Profile ${name} was not found.`),
    not(isSso),
    fail(
      ({ name }) => `Profile ${name} is not configured with SSO credentials.`,
    ),
    fromSso,
  ),
);

const isGiven = or(
  get("ssoStartUrl"),
  get("ssoAccountId"),
  get("ssoRegion"),
  get("ssoRoleName"),
  get("ssoSession"),
);

const isIncomplete = or(
  not(get("ssoStartUrl")),
  not(get("ssoAccountId")),
  not(get("ssoRegion")),
  not(get("ssoRoleName")),
);

const incomplete = failLast(
  () =>
    'Incomplete configuration. The fromSSO() argument hash must include "ssoStartUrl", "ssoAccountId", "ssoRegion", "ssoRoleName"',
);

const fromCode = pipe(
  all({
    options: identity,
    settings: pipe(loadProfile, get("profile")),
    profile: all({
      sso_start_url: get("ssoStartUrl"),
      sso_account_id: get("ssoAccountId"),
      sso_region: get("ssoRegion"),
      sso_role_name: get("ssoRoleName"),
      sso_session: get("ssoSession"),
    }),
  }),
  exchangeToken,
);

const noClient = failLast(
  () =>
    "The option ssoClient is not supported by @grucloud/credential-providers: use clientConfig.",
);

// The credentials of a profile with SSO, or of the options
export const fromSSO = keepByProfile(
  pipe(
    when(get("ssoClient"), noClient),
    switchCase(not(isGiven), fromProfile, isIncomplete, incomplete, fromCode),
  ),
);
