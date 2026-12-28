import { all, assign, get, identity, not, or, pipe, when } from "riocuru";
import { defaultRegion } from "./defaultRegion.js";
import { fail } from "./fail.js";
import { env, firstOf } from "./firstOf.js";
import { keep } from "./keep.js";
import { assumeRoleWithToken, sessionName } from "./sources.js";
import { readToken } from "./tokenFile.js";

const exchange = pipe(
  all({
    options: identity,
    params: all({
      RoleArn: get("roleArn"),
      RoleSessionName: pipe(get("roleSessionName"), sessionName),
      WebIdentityToken: get("webIdentityToken"),
      ProviderId: get("providerId"),
      PolicyArns: get("policyArns"),
      Policy: get("policy"),
      DurationSeconds: get("durationSeconds"),
    }),
  }),
  assign({ region: defaultRegion }),
  assumeRoleWithToken,
);

// The credentials of a role for the token of a web identity
export const fromWebToken = keep(exchange);

// The same, with the token of a file which is read again at each renewal. The variables are
// the ones of a service account of EKS.
export const fromTokenFile = keep(
  pipe(
    assign({
      file: firstOf([
        get("webIdentityTokenFile"),
        env("AWS_WEB_IDENTITY_TOKEN_FILE"),
      ]),
      roleArn: firstOf([get("roleArn"), env("AWS_ROLE_ARN")]),
      roleSessionName: firstOf([
        get("roleSessionName"),
        env("AWS_ROLE_SESSION_NAME"),
      ]),
    }),
    when(
      or(not(get("file")), not(get("roleArn"))),
      fail(() => "Web identity configuration not specified"),
    ),
    assign({ webIdentityToken: pipe(get("file"), readToken) }),
    exchange,
  ),
);
