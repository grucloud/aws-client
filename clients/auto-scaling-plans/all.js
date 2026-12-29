import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { autoScalingPlans as namedAutoScalingPlans } from "./auto-scaling-plans.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(Object.keys(actions));

export const autoScalingPlans = byName({
  factory: namedAutoScalingPlans,
  actions,
});
