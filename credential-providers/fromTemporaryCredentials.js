import {
  all,
  assign,
  get,
  identity,
  not,
  omit,
  pipe,
  switchCase,
} from "riocuru";
import { defaultRegion } from "./defaultRegion.js";
import { failLast } from "./fail.js";
import { firstOf } from "./firstOf.js";
import { fromNodeProviderChain } from "./fromNodeProviderChain.js";
import { keep } from "./keep.js";
import { assumeRoleOfCode, sessionName } from "./sources.js";

const mfaCode = switchCase(
  not(get("params.SerialNumber")),
  get("params.TokenCode"),
  not(get("mfaCodeProvider")),
  failLast(
    () =>
      "Temporary credential requires multi-factor authentication, but no MFA code callback was provided.",
  ),
  ({ mfaCodeProvider, params }) => mfaCodeProvider(params.SerialNumber),
);

// The credentials of a role, assumed with masterCredentials or with the default ones.
// Never the ones of the calling client: its credentials are this provider.
export const fromTemporaryCredentials = keep(
  pipe(
    all({
      options: identity,
      credentials: firstOf([
        get("masterCredentials"),
        get("clientConfig.credentials"),
        () => fromNodeProviderChain(),
      ]),
      params: pipe(
        all({ params: get("params"), TokenCode: mfaCode }),
        ({ params, TokenCode }) => ({
          ...params,
          RoleSessionName: sessionName(params.RoleSessionName),
          TokenCode,
        }),
      ),
    }),
    assign({ region: defaultRegion }),
    assumeRoleOfCode,
    // As in the AWS SDK
    omit(["accountId"]),
  ),
);
