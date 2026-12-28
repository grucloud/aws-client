import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { cloudwatch as namedCloudwatch } from "./cloudwatch.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const cloudwatch = byName({ factory: namedCloudwatch, actions });
