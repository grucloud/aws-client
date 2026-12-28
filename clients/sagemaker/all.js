import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { sagemaker as namedSagemaker } from "./sagemaker.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const sagemaker = byName({ factory: namedSagemaker, actions });
