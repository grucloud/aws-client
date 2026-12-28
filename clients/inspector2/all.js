import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { inspector2 as namedInspector2 } from "./inspector2.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const inspector2 = byName({ factory: namedInspector2, actions });
