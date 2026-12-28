import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { rolesanywhere as namedRolesanywhere } from "./rolesanywhere.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const rolesanywhere = byName({ factory: namedRolesanywhere, actions });
