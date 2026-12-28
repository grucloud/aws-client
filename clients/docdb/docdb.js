import { client } from "@grucloud/aws-client-core";
import { model } from "./operations.js";
export * from "./operations.js";

export const docdb = client({
  service: "docdb",
  model,
  signingName: "rds",
  isGovFips: true,
});
