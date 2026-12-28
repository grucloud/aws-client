import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { kafka as namedKafka } from "./kafka.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const kafka = byName({ factory: namedKafka, actions });
