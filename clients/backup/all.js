import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { backup as namedBackup } from "./backup.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const backup = byName({ factory: namedBackup, actions });
