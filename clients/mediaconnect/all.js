import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { mediaconnect as namedMediaconnect } from "./mediaconnect.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(Object.keys(actions));

export const mediaconnect = byName({ factory: namedMediaconnect, actions });
