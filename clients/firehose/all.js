import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { firehose as namedFirehose } from "./firehose.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const firehose = byName({ factory: namedFirehose, actions });
