import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { osis as namedOsis } from "./osis.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(Object.keys(actions));

export const osis = byName({ factory: namedOsis, actions });
