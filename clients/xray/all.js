import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { xray as namedXRay } from "./xray.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(Object.keys(actions));

export const xray = byName({ factory: namedXRay, actions });
