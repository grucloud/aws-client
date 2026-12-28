import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { appintegrations as namedAppintegrations } from "./appintegrations.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const appintegrations = byName({
  factory: namedAppintegrations,
  actions,
});
