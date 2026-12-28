import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { opensearchserverless as namedOpenSearchServerless } from "./opensearchserverless.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const opensearchserverless = byName({
  factory: namedOpenSearchServerless,
  actions,
});
