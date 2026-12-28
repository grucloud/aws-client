import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { apprunner as namedAppRunner } from "./apprunner.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const apprunner = byName({ factory: namedAppRunner, actions });
