import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { appsync as namedAppSync } from "./appsync.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const appsync = byName({ factory: namedAppSync, actions });
