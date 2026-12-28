import { client } from "@grucloud/aws-client-core";
import { model } from "./operations.js";
export * from "./operations.js";

export const ssoAdmin = client({
  service: "sso-admin",
  model,
  signingName: "sso",
  isGovFips: true,
});
