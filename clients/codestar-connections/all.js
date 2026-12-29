import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { codestarConnections as namedCodestarConnections } from "./codestar-connections.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(Object.keys(actions));

export const codestarConnections = byName({
  factory: namedCodestarConnections,
  actions,
});
