import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { autoScaling as namedAutoScaling } from "./auto-scaling.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const autoScaling = byName({ factory: namedAutoScaling, actions });
