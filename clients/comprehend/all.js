import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { comprehend as namedComprehend } from "./comprehend.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(Object.keys(actions));

export const comprehend = byName({ factory: namedComprehend, actions });
