import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { lambda as namedLambda } from "./lambda.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const lambda = byName({ factory: namedLambda, actions });
