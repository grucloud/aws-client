import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { sfn as namedSFN } from "./sfn.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const sfn = byName({ factory: namedSFN, actions });
