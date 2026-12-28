import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { secretsManager as namedSecretsManager } from "./secrets-manager.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const secretsManager = byName({ factory: namedSecretsManager, actions });
