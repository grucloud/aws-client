import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { acmPca as namedACMPCA } from "./acm-pca.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(Object.keys(actions));

export const acmPca = byName({ factory: namedACMPCA, actions });
