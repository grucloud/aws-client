import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { cloudhsmV2 as namedCloudHSMV2 } from "./cloudhsm-v2.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const cloudhsmV2 = byName({ factory: namedCloudHSMV2, actions });
