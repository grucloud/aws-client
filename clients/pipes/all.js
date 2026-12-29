import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { pipes as namedPipes } from "./pipes.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(Object.keys(actions));

export const pipes = byName({ factory: namedPipes, actions });
