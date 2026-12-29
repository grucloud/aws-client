import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { athena as namedAthena } from "./athena.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(Object.keys(actions));

export const athena = byName({ factory: namedAthena, actions });
