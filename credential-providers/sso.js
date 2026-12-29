import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import {
  pipe,
  all,
  and,
  applyTo,
  assign,
  callProp,
  join as joinWith,
  filter,
  get,
  gt,
  isFunction,
  keys,
  gte,
  memoize,
  not,
  or,
  switchCase,
  tap,
  tryCatch,
  when,
} from "riocuru";
import { endpointFor } from "@grucloud/aws-client-core";
import { firstOf } from "./firstOf.js";
import { transportOf } from "@grucloud/aws-client-core/v3";
import { endpointSettings } from "./endpointSettings.js";
import { failLast as fail } from "./fail.js";

// Gets { name, profile, files, options }, like the other sources.
// "aws sso login" writes the token in a file, which is exchanged for credentials.

// As the AWS SDK: a token is renewed when it expires in less than 5 minutes.
const margin = 5 * 60e3;

const refresh =
  "To refresh this SSO session run 'aws sso login' with the corresponding profile.";

const hash = (text) => createHash("sha1").update(text).digest("hex");

const fileOf = (key) =>
  join(homedir(), ".aws", "sso", "cache", hash(key) + ".json");

const readText = (encoding) => (file) => readFile(file, encoding);

// One setting is enough: the missing ones are an error.
export const isSso = or(
  get("profile.sso_session"),
  get("profile.sso_start_url"),
  get("profile.sso_account_id"),
  get("profile.sso_region"),
  get("profile.sso_role_name"),
);

// The settings of the session win over the ones of the profile.
const addSession = when(
  get("profile.sso_session"),
  pipe(
    assign({
      session: ({ files, profile }) =>
        files.config.get("sso-session." + profile.sso_session),
    }),
    switchCase(
      not(get("session")),
      fail(
        ({ profile }) =>
          `Sso session '${profile.sso_session}' could not be found in the configuration file.`,
      ),
      assign({
        profile: ({ profile, session }) => ({
          ...profile,
          sso_region: session.sso_region,
          sso_start_url: session.sso_start_url,
        }),
      }),
    ),
  ),
);

const isIncomplete = or(
  not(get("profile.sso_start_url")),
  not(get("profile.sso_account_id")),
  not(get("profile.sso_region")),
  not(get("profile.sso_role_name")),
);

const incomplete = fail(
  pipe(
    get("profile"),
    keys,
    joinWith(", "),
    (names) =>
      `Profile is configured with invalid SSO credentials. Required parameters "sso_account_id", "sso_region", "sso_role_name", "sso_start_url". Got ${names}\nReference: https://docs.aws.amazon.com/cli/latest/userguide/cli-configure-sso.html`,
  ),
);

const readToken = pipe(get("key"), fileOf, readText("utf8"), JSON.parse);

const timeLeft = pipe(
  get("token.expiresAt"),
  (expiresAt) => new Date(expiresAt) - Date.now(),
);

const isInvalid = or(
  not(get("token.accessToken")),
  pipe(timeLeft, Number.isNaN),
);

const isExpired = pipe(timeLeft, gte(0));

const expiresSoon = pipe(timeLeft, gte(margin));

const canRenew = and(
  get("profile.sso_session"),
  get("token.clientId"),
  get("token.clientSecret"),
  get("token.refreshToken"),
);

const failure = pipe(
  all([
    ({ status }) => `The SSO request failed with the status ${status}.`,
    ({ body }) => body.message ?? body.error_description,
  ]),
  filter(Boolean),
  joinWith(" "),
);

// The body of an error may not be JSON.
const readAnswer = pipe(
  all({
    ok: get("ok"),
    status: get("status"),
    body: tryCatch(callProp("json"), () => ({})),
  }),
  switchCase(get("ok"), get("body"), fail(failure)),
);

// As in the AWS SDK, the region of the code is for the credentials, not for the token.
const portalRegion = pipe(
  firstOf([get("options.clientConfig.region"), get("profile.sso_region")]),
  when(isFunction, applyTo()),
);

const urlOf = ({ service, path, region, options, settings }) =>
  pipe(
    { options, settings },
    endpointSettings,
    assign({ region: () => region }),
    endpointFor({ service, isGovFips: true }),
    (endpoint) => new URL(path, endpoint),
  );

// The requests are not signed: the token is the secret.
const send = pipe(
  assign({
    url: urlOf,
    transport: pipe(get("options.clientConfig", {}), transportOf),
  }),
  ({ transport, url, method, headers, body }) =>
    transport(url, { method, headers, body, redirect: "error" }),
  readAnswer,
);

const createToken = ({ profile, options, settings, token }) =>
  send({
    region: profile.sso_region,
    options,
    settings,
    service: "oidc",
    path: "/token",
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      clientId: token.clientId,
      clientSecret: token.clientSecret,
      refreshToken: token.refreshToken,
      grantType: "refresh_token",
    }),
  });

const toToken =
  ({ token }) =>
  ({ accessToken, expiresIn, refreshToken = token.refreshToken }) => ({
    ...token,
    accessToken,
    refreshToken,
    expiresAt: new Date(Date.now() + expiresIn * 1000).toISOString(),
  });

// The next processes read the new token from the file. The credentials are
// still good when it cannot be written.
const saveToken = ({ key }) =>
  tap(
    tryCatch(
      (token) =>
        // The mode is for a new file: an existing one keeps its own.
        writeFile(fileOf(key), JSON.stringify(token, null, 2), { mode: 0o600 }),
      () => undefined,
    ),
  );

// As in the AWS SDK, a renewal which fails is not tried again for 30 seconds.
const COOLDOWN = 30e3;

const failures = new Map();

const hasFailed = gt(
  ({ key }) => failures.get(key) ?? -Infinity,
  () => Date.now() - COOLDOWN,
);

const keepFailure = tap(({ key }) => {
  failures.set(key, Date.now());
});

// The profiles of a session share one renewal: a refresh token works once.
const renew = memoize({ resolver: get("key") })((context) =>
  pipe(
    context,
    tryCatch(
      pipe(createToken, toToken(context), saveToken(context)),
      // Still valid for some minutes, or the next check rejects it
      () => pipe(context, keepFailure, get("token")),
      () => renew.cache.delete(context.key),
    ),
  ),
);

const invalid = fail(
  () => `The SSO session associated with this profile is invalid. ${refresh}`,
);

const expired = fail(
  () => `The SSO session associated with this profile has expired. ${refresh}`,
);

const getToken = pipe(
  assign({
    key: ({ profile }) => profile.sso_session ?? profile.sso_start_url,
  }),
  assign({ token: tryCatch(readToken, () => ({})) }),
  when(isInvalid, invalid),
  when(and(expiresSoon, canRenew, not(hasFailed)), assign({ token: renew })),
  when(isExpired, expired),
);

const credentialsPath = pipe(
  get("profile"),
  all({ role_name: get("sso_role_name"), account_id: get("sso_account_id") }),
  (query) => `/federation/credentials?${new URLSearchParams(query)}`,
);

const getRoleCredentials = pipe(
  all({
    region: portalRegion,
    options: get("options"),
    settings: get("settings"),
    service: () => "portal.sso",
    path: credentialsPath,
    method: () => "GET",
    headers: ({ token }) => ({ "x-amz-sso_bearer_token": token.accessToken }),
  }),
  send,
  get("roleCredentials", {}),
);

const isComplete = and(
  get("accessKeyId"),
  get("secretAccessKey"),
  get("sessionToken"),
  get("expiration"),
);

// Gets a complete profile
export const exchangeToken = pipe(
  getToken,
  getRoleCredentials,
  switchCase(
    isComplete,
    ({ accessKeyId, secretAccessKey, sessionToken, expiration }) => ({
      accessKeyId,
      secretAccessKey,
      sessionToken,
      expiration: new Date(expiration),
    }),
    fail(() => "SSO returns an invalid temporary credential."),
  ),
);

export const fromSso = pipe(
  addSession,
  when(isIncomplete, incomplete),
  exchangeToken,
);
