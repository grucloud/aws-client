import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { schemas as namedSchemas } from "./schemas.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const schemas = byName({ factory: namedSchemas, actions });
