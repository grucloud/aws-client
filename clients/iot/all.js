import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { iot as namedIot } from "./iot.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const iot = byName({ factory: namedIot, actions });
