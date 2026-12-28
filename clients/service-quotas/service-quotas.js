import { client } from "@grucloud/aws-client-core";
import { model } from "./operations.js";
export * from "./operations.js";

export const serviceQuotas = client({
  service: "service-quotas",
  model,
  signingName: "servicequotas",
  isGovFips: true,
});
