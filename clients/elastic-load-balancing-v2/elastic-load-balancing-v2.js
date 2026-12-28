import { client } from "@grucloud/aws-client-core";
import { model } from "./operations.js";
export * from "./operations.js";

export const elasticLoadBalancingV2 = client({
  service: "elastic-load-balancing-v2",
  signingName: "elasticloadbalancing",
  model,
  isGovFips: true,
});
