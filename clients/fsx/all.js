import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { fsx as namedFSx } from "./fsx.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const fsx = byName({ factory: namedFSx, actions });
