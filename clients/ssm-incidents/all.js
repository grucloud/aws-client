import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { ssmIncidents as namedSsmIncidents } from "./ssm-incidents.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const ssmIncidents = byName({ factory: namedSsmIncidents, actions });
