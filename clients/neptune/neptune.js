import { client } from "@grucloud/aws-client-core";
import { model } from "./operations.js";
export * from "./operations.js";

export const neptune = client({
  service: "neptune",
  model,
  signingName: "rds",
  isGovFips: true,
});
