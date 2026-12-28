import { client } from "@grucloud/aws-client-core";
import { model } from "./operations.js";
export * from "./operations.js";

export const cloudwatchLogs = client({
  service: "cloudwatch-logs",
  signingName: "logs",
  model,
  isGovFips: true,
});
