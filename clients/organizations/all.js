import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { organizations as namedOrganizations } from "./organizations.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const organizations = byName({ factory: namedOrganizations, actions });
