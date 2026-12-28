import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { cloudfront as namedCloudFront } from "./cloudfront.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const cloudfront = byName({ factory: namedCloudFront, actions });
