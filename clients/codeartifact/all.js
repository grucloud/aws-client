import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { codeartifact as namedCodeartifact } from "./codeartifact.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const codeartifact = byName({ factory: namedCodeartifact, actions });
