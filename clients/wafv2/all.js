import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { wafv2 as namedWAFV2 } from "./wafv2.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const wafv2 = byName({ factory: namedWAFV2, actions });
