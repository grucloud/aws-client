import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { s3 as namedS3, s3Presigner as namedS3Presigner } from "./s3.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const s3 = byName({ factory: namedS3, actions });

export const s3Presigner = byName({ factory: namedS3Presigner, actions });
