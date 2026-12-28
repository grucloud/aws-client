import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { rds as namedRDS } from "./rds.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const rds = byName({ factory: namedRDS, actions });
