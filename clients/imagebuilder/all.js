import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { imagebuilder as namedImagebuilder } from "./imagebuilder.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(Object.keys(actions));

export const imagebuilder = byName({ factory: namedImagebuilder, actions });
