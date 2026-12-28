import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { route53RecoveryReadiness as namedRoute53RecoveryReadiness } from "./route53-recovery-readiness.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const route53RecoveryReadiness = byName({
  factory: namedRoute53RecoveryReadiness,
  actions,
});
