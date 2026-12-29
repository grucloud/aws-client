import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { accessanalyzer as namedAccessanalyzer } from "./accessanalyzer.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(Object.keys(actions));

export const accessanalyzer = byName({ factory: namedAccessanalyzer, actions });
