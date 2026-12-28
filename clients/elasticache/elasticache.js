import { client } from "@grucloud/aws-client-core";
import { model } from "./operations.js";
export * from "./operations.js";

export const elasticache = client({
  service: "elasticache",
  model,
  isGovFips: true,
});
