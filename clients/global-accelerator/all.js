import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { globalAccelerator as namedGlobalAccelerator } from "./global-accelerator.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const globalAccelerator = byName({
  factory: namedGlobalAccelerator,
  actions,
});
