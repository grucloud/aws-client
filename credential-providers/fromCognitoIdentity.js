import {
  all,
  applyTo,
  assign,
  get,
  isEmpty,
  isFunction,
  map,
  noop,
  not,
  or,
  pipe,
  reject,
  switchCase,
  tap,
  tryCatch,
  unless,
  when,
} from "riocuru";
import { fail, failLast } from "./fail.js";
import { firstOf } from "./firstOf.js";
import { keep } from "./keep.js";
import { CognitoIdentity } from "./cognitoIdentity.js";

const noClient = failLast(
  () =>
    "The option client is not supported by @grucloud/credential-providers: use clientConfig.",
);

// As in the AWS SDK, the region and the profile may be the ones of the calling client.
const createClient = pipe(
  when(get("client"), noClient),
  ({ clientConfig, callerClientConfig }) =>
    new CognitoIdentity({
      ...clientConfig,
      region: clientConfig?.region ?? callerClientConfig?.region,
      profile: clientConfig?.profile ?? callerClientConfig?.profile,
    }),
);

// The token of each identity provider, or a function which returns it
const resolveLogins = pipe(
  get("logins"),
  when(Boolean, map(when(isFunction, applyTo()))),
);

const missing = (what) =>
  fail(() => `Response from Amazon Cognito contained no ${what}`);

const toCredentials = switchCase(
  not(get("answer.Credentials")),
  missing("credentials"),
  not(get("answer.Credentials.AccessKeyId")),
  missing("access key ID"),
  not(get("answer.Credentials.SecretKey")),
  missing("secret key"),
  all({
    identityId: get("identityId"),
    accessKeyId: get("answer.Credentials.AccessKeyId"),
    secretAccessKey: get("answer.Credentials.SecretKey"),
    sessionToken: get("answer.Credentials.SessionToken"),
    expiration: get("answer.Credentials.Expiration"),
  }),
);

const getCredentials = pipe(
  assign({ client: createClient, tokens: resolveLogins }),
  assign({
    answer: ({ client, identityId, customRoleArn, tokens }) =>
      client.getCredentialsForIdentity({
        IdentityId: identityId,
        CustomRoleArn: customRoleArn,
        Logins: tokens,
      }),
  }),
  toCredentials,
);

// The credentials of an identity of Amazon Cognito
export const fromCognitoIdentity = keep(getCredentials);

// The identities of the pools, for the next providers of this process
const identities = new Map();

const defaultCache = {
  getItem: (key) => identities.get(key),
  setItem: (...item) => identities.set(...item),
  removeItem: (key) => identities.delete(key),
};

const isAnonymous = or(not(get("logins")), pipe(get("logins"), isEmpty));

const userOf = firstOf([
  get("userIdentifier"),
  switchCase(isAnonymous, "ANONYMOUS", undefined),
]);

const keyOf = pipe(
  all({ user: userOf, pool: get("identityPoolId") }),
  switchCase(
    get("user"),
    ({ user, pool }) => `aws:cognito-identity-credentials:${pool}:${user}`,
    undefined,
  ),
);

const readCache = switchCase(
  get("key"),
  ({ cache, key }) => cache.getItem(key),
  undefined,
);

// A cache which fails is only slower.
const ignoreErrors = (write) => tap(when(get("key"), tryCatch(write, noop)));

const createIdentity = pipe(
  assign({ client: createClient, tokens: resolveLogins }),
  ({ client, accountId, identityPoolId, tokens }) =>
    client.getId({
      AccountId: accountId,
      IdentityPoolId: identityPoolId,
      Logins: tokens,
    }),
  get("IdentityId"),
  when(not(Boolean), missing("identity ID")),
);

const findIdentity = pipe(
  assign({ identityId: readCache }),
  unless(
    get("identityId"),
    pipe(
      assign({ identityId: createIdentity }),
      ignoreErrors(({ cache, key, identityId }) =>
        cache.setItem(key, identityId),
      ),
    ),
  ),
);

// The credentials of an identity of a pool, which is created the first time. It is
// created again when it has no credentials.
export const fromCognitoIdentityPool = keep(
  pipe(
    assign({ cache: get("cache", defaultCache), key: keyOf }),
    tryCatch(pipe(findIdentity, getCredentials), (error, context) =>
      pipe(
        context,
        ignoreErrors(({ cache, key }) => cache.removeItem(key)),
        () => reject(error),
      ),
    ),
  ),
);
