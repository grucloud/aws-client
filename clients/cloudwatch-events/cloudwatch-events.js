import { client } from "@grucloud/aws-client-core";
import { model } from "./operations.js";
export * from "./operations.js";

export const cloudwatchEvents = client({
  service: "cloudwatch-events",
  signingName: "events",
  model,
  isGovFips: true,
});
