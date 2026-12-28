import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { efs as namedEFS } from "./efs.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const efs = byName({ factory: namedEFS, actions });
