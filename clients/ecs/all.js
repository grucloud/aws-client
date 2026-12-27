import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { ecs as namedECS } from "./ecs.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const ecs = byName({ factory: namedECS, actions });
