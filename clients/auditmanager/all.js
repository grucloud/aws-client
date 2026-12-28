import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { auditmanager as namedAuditManager } from "./auditmanager.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const auditmanager = byName({ factory: namedAuditManager, actions });
