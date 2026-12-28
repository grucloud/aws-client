import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { rbin as namedRbin } from "./rbin.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const rbin = byName({ factory: namedRbin, actions });
