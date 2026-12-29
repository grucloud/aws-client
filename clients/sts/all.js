import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { sts as namedSTS } from "./sts.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(Object.keys(actions));

export const sts = byName({ factory: namedSTS, actions });
