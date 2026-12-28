import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { mq as namedMq } from "./mq.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const mq = byName({ factory: namedMq, actions });
