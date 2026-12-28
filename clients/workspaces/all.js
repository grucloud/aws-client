import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { workspaces as namedWorkSpaces } from "./workspaces.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const workspaces = byName({ factory: namedWorkSpaces, actions });
