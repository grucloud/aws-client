import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { mediatailor as namedMediatailor } from "./mediatailor.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const mediatailor = byName({ factory: namedMediatailor, actions });
