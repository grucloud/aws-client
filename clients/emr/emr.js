import { client } from "@grucloud/aws-client-core";
import { model } from "./operations.js";
export * from "./operations.js";

export const emr = client({
  service: "emr",
  model,
  signingName: "elasticmapreduce",
  isGovFips: true,
});
