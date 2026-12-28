import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { keyspaces as namedKeyspaces } from "./keyspaces.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const keyspaces = byName({ factory: namedKeyspaces, actions });
