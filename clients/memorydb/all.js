import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { memorydb as namedMemoryDB } from "./memorydb.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(Object.keys(actions));

export const memorydb = byName({ factory: namedMemoryDB, actions });
