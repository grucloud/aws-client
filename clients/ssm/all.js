import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { ssm as namedSSM } from "./ssm.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const ssm = byName({ factory: namedSSM, actions });
