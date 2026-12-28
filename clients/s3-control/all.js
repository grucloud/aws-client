import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { s3Control as namedS3Control } from "./s3-control.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const s3Control = byName({ factory: namedS3Control, actions });
