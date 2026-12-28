import { client } from "@grucloud/aws-client-core";
import { model } from "./operations.js";
export * from "./operations.js";

export const route53Domains = client({
  service: "route-53-domains",
  model,
  signingName: "route53domains",
});
