import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { elasticLoadBalancingV2 as namedElasticLoadBalancingV2 } from "./elastic-load-balancing-v2.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const elasticLoadBalancingV2 = byName({
  factory: namedElasticLoadBalancingV2,
  actions,
});
