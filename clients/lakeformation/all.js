import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { lakeformation as namedLakeformation } from "./lakeformation.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const lakeformation = byName({ factory: namedLakeformation, actions });
