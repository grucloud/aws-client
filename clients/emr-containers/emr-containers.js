import { client } from "@grucloud/aws-client-core";
import { model } from "./operations.js";
export * from "./operations.js";

export const emrContainers = client({
  service: "emr-containers",
  model,
  isGovFips: true,
});
