import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { kms as namedKMS } from "./kms.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const kms = byName({ factory: namedKMS, actions });
