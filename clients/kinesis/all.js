import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { kinesis as namedKinesis } from "./kinesis.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const kinesis = byName({ factory: namedKinesis, actions });
