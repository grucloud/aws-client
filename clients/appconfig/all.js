import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { appconfig as namedAppconfig } from "./appconfig.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const appconfig = byName({ factory: namedAppconfig, actions });
