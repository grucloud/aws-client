import { client } from "@grucloud/aws-client-core";
import { model } from "./operations.js";
export * from "./operations.js";

export const route53RecoveryReadiness = client({
  service: "route53-recovery-readiness",
  model,
});
