import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { fis as namedFis } from "./fis.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const fis = byName({ factory: namedFis, actions });
