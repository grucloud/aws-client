import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { workspacesWeb as namedWorkspacesWeb } from "./workspaces-web.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const workspacesWeb = byName({ factory: namedWorkspacesWeb, actions });
