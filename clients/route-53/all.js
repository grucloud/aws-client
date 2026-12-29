import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { route53 as namedRoute53 } from "./route-53.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(Object.keys(actions));

export const route53 = byName({ factory: namedRoute53, actions });
