import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { amplify as namedAmplify } from "./amplify.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const amplify = byName({ factory: namedAmplify, actions });
