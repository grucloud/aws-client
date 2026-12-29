import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { guardduty as namedGuardduty } from "./guardduty.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(Object.keys(actions));

export const guardduty = byName({ factory: namedGuardduty, actions });
