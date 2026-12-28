import { client } from "@grucloud/aws-client-core";
import { model } from "./operations.js";
export * from "./operations.js";

export const route53resolver = client({
  service: "route53resolver",
  model,
  isGovFips: true,
});
