import { client } from "@grucloud/aws-client-core";
import { model } from "./operations.js";
export * from "./operations.js";

export const identitystore = client({
  service: "identitystore",
  model,
  isGovFips: true,
});
