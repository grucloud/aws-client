import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { glacier as namedGlacier } from "./glacier.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const glacier = byName({ factory: namedGlacier, actions });
