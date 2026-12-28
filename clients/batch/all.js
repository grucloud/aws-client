import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { batch as namedBatch } from "./batch.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const batch = byName({ factory: namedBatch, actions });
