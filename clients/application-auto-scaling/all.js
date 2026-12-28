import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { applicationAutoScaling as namedApplicationAutoScaling } from "./application-auto-scaling.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const applicationAutoScaling = byName({
  factory: namedApplicationAutoScaling,
  actions,
});
