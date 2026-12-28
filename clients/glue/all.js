import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { glue as namedGlue } from "./glue.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const glue = byName({ factory: namedGlue, actions });
