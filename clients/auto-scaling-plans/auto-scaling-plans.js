import { client } from "@grucloud/aws-client-core";
import { model } from "./operations.js";
export * from "./operations.js";

export const autoScalingPlans = client({
  service: "auto-scaling-plans",
  model,
  signingName: "autoscaling-plans",
  isGovFips: true,
});
