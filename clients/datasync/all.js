import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { datasync as namedDataSync } from "./datasync.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const datasync = byName({ factory: namedDataSync, actions });
