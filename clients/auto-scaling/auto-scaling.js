import { client } from "@grucloud/aws-client-core";
import { model } from "./operations.js";
export * from "./operations.js";

export const autoScaling = client({
  service: "auto-scaling",
  model,
  signingName: "autoscaling",
  isGovFips: true,
});
