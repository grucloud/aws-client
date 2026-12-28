import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { cloudtrail as namedCloudTrail } from "./cloudtrail.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const cloudtrail = byName({ factory: namedCloudTrail, actions });
