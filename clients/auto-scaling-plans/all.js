import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { autoScalingPlans as namedAutoScalingPlans } from "./auto-scaling-plans.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const autoScalingPlans = byName({
  factory: namedAutoScalingPlans,
  actions,
});
