import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { resiliencehub as namedResiliencehub } from "./resiliencehub.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const resiliencehub = byName({ factory: namedResiliencehub, actions });
