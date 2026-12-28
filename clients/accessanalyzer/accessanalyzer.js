import { client } from "@grucloud/aws-client-core";
import { model } from "./operations.js";
export * from "./operations.js";

export const accessanalyzer = client({
  service: "accessanalyzer",
  model,
  signingName: "access-analyzer",
  isGovFips: true,
});
