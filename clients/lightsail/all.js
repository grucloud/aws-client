import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { lightsail as namedLightsail } from "./lightsail.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const lightsail = byName({ factory: namedLightsail, actions });
