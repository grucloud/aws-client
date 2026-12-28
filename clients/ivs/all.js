import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { ivs as namedIvs } from "./ivs.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const ivs = byName({ factory: namedIvs, actions });
