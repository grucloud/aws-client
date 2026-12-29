import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { internetmonitor as namedInternetmonitor } from "./internetmonitor.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(Object.keys(actions));

export const internetmonitor = byName({
  factory: namedInternetmonitor,
  actions,
});
