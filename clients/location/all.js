import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { location as namedLocation } from "./location.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const location = byName({ factory: namedLocation, actions });
