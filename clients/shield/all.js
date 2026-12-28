import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { shield as namedShield } from "./shield.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const shield = byName({ factory: namedShield, actions });
