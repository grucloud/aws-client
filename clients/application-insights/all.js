import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { applicationInsights as namedApplicationInsights } from "./application-insights.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const applicationInsights = byName({
  factory: namedApplicationInsights,
  actions,
});
