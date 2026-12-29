import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { configService as namedConfigService } from "./config-service.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(Object.keys(actions));

export const configService = byName({ factory: namedConfigService, actions });
