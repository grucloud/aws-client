import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { kendra as namedKendra } from "./kendra.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const kendra = byName({ factory: namedKendra, actions });
