import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { eventbridge as namedEventbridge } from "./eventbridge.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(Object.keys(actions));

export const eventbridge = byName({ factory: namedEventbridge, actions });
