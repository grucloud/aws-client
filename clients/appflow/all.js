import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { appflow as namedAppflow } from "./appflow.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(Object.keys(actions));

export const appflow = byName({ factory: namedAppflow, actions });
