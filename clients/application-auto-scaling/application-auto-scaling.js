import { client } from "@grucloud/aws-client-core";
import { model } from "./operations.js";
export * from "./operations.js";

export const applicationAutoScaling = client({
  service: "application-auto-scaling",
  model,
  signingName: "application-autoscaling",
  isGovFips: true,
});
