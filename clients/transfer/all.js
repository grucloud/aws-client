import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { transfer as namedTransfer } from "./transfer.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const transfer = byName({ factory: namedTransfer, actions });
