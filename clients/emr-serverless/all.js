import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { emrServerless as namedEmrServerless } from "./emr-serverless.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const emrServerless = byName({ factory: namedEmrServerless, actions });
