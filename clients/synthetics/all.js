import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { synthetics as namedSynthetics } from "./synthetics.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const synthetics = byName({ factory: namedSynthetics, actions });
