import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { docdb as namedDocdb } from "./docdb.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(Object.keys(actions));

export const docdb = byName({ factory: namedDocdb, actions });
