import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { directoryService as namedDirectoryService } from "./directory-service.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const directoryService = byName({
  factory: namedDirectoryService,
  actions,
});
