import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { sqs as namedSQS } from "./sqs.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const sqs = byName({ factory: namedSQS, actions });
