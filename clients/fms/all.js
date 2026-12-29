import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { fms as namedFMS } from "./fms.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(Object.keys(actions));

export const fms = byName({ factory: namedFMS, actions });
