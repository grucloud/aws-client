import { client, endpointFor, partition } from "@grucloud/aws-client-core";
import { and, eq, get, isIn, not, or, pipe, set, when } from "riocuru";
import { model } from "./operations.js";
export * from "./operations.js";

const US_FIPS = ["us-east-1", "us-east-2", "us-west-1", "us-west-2"];

const prefix = pipe(get("region"), partition, get("prefix"));

// In the aws partition, the usual endpoint and the US FIPS ones serve IPv6.
const isAlreadyDualstack = and(
  eq(prefix, ""),
  or(not(get("useFipsEndpoint")), pipe(get("region"), isIn(US_FIPS))),
);

export const cognitoIdentityProvider = client({
  service: "cognito-identity-provider",
  model,
  signingName: "cognito-idp",
  endpointForRegion: pipe(
    when(isAlreadyDualstack, set("useDualstackEndpoint", false)),
    endpointFor({ service: "cognito-idp" }),
  ),
});
