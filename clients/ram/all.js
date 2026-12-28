import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { ram as namedRam } from "./ram.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const ram = byName({ factory: namedRam, actions });
