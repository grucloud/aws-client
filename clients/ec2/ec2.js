import { client } from "@grucloud/aws-client-core";
import { model } from "./operations.js";
export * from "./operations.js";

export const ec2 = client({
  service: "ec2",
  model,
  ec2Query: true,
  isGovFips: true,
});
