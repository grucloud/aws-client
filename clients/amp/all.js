import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { amp as namedAmp } from "./amp.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const amp = byName({ factory: namedAmp, actions });
