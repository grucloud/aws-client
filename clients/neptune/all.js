import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { neptune as namedNeptune } from "./neptune.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(Object.keys(actions));

export const neptune = byName({ factory: namedNeptune, actions });
