import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { mwaa as namedMwaa } from "./mwaa.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const mwaa = byName({ factory: namedMwaa, actions });
