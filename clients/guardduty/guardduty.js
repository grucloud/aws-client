import { client } from "@grucloud/aws-client-core";
import { model } from "./operations.js";
export * from "./operations.js";

export const guardduty = client({
  service: "guardduty",
  model,
  isGovFips: true,
});
