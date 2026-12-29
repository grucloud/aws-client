import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { costExplorer as namedCostExplorer } from "./cost-explorer.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(Object.keys(actions));

export const costExplorer = byName({ factory: namedCostExplorer, actions });
