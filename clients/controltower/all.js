import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { controltower as namedControltower } from "./controltower.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const controltower = byName({ factory: namedControltower, actions });
