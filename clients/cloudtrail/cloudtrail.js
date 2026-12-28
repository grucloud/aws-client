import { client } from "@grucloud/aws-client-core";
import { model } from "./operations.js";
export * from "./operations.js";

export const cloudtrail = client({
  service: "cloudtrail",
  model,
  isGovFips: true,
});
