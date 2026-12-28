import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { redshiftServerless as namedRedshiftServerless } from "./redshift-serverless.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const redshiftServerless = byName({
  factory: namedRedshiftServerless,
  actions,
});
