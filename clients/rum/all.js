import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { rum as namedRum } from "./rum.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const rum = byName({ factory: namedRum, actions });
