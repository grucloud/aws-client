import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { route53RecoveryControlConfig as namedRoute53RecoveryControlConfig } from "./route53-recovery-control-config.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const route53RecoveryControlConfig = byName({
  factory: namedRoute53RecoveryControlConfig,
  actions,
});
