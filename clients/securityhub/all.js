import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { securityhub as namedSecurityhub } from "./securityhub.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const securityhub = byName({ factory: namedSecurityhub, actions });
