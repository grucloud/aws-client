import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { quicksight as namedQuicksight } from "./quicksight.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const quicksight = byName({ factory: namedQuicksight, actions });
