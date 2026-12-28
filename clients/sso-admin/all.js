import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { ssoAdmin as namedSsoAdmin } from "./sso-admin.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const ssoAdmin = byName({ factory: namedSsoAdmin, actions });
