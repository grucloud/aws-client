import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { scheduler as namedScheduler } from "./scheduler.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const scheduler = byName({ factory: namedScheduler, actions });
