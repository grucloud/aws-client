import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { cloudformation as namedCloudformation } from "./cloudformation.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const cloudformation = byName({ factory: namedCloudformation, actions });
