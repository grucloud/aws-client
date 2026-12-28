import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { acm as namedACM } from "./acm.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const acm = byName({ factory: namedACM, actions });
