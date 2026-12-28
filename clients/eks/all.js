import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { eks as namedEks } from "./eks.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const eks = byName({ factory: namedEks, actions });
