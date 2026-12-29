import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { rdsData as namedRDSData } from "./rds-data.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const rdsData = byName({ factory: namedRDSData, actions });
