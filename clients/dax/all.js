import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { dax as namedDAX } from "./dax.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const dax = byName({ factory: namedDAX, actions });
