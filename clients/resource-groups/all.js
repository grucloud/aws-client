import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { resourceGroups as namedResourceGroups } from "./resource-groups.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const resourceGroups = byName({ factory: namedResourceGroups, actions });
