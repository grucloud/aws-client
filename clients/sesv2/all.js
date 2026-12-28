import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { sesv2 as namedSesv2 } from "./sesv2.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const sesv2 = byName({ factory: namedSesv2, actions });
