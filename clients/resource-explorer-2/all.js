import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { resourceExplorer2 as namedResourceExplorer2 } from "./resource-explorer-2.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const resourceExplorer2 = byName({
  factory: namedResourceExplorer2,
  actions,
});
