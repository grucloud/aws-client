import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { sns as namedSNS } from "./sns.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const sns = byName({ factory: namedSNS, actions });
