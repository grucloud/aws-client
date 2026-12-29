import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { detective as namedDetective } from "./detective.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(Object.keys(actions));

export const detective = byName({ factory: namedDetective, actions });
