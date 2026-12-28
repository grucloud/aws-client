import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { macie2 as namedMacie2 } from "./macie2.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const macie2 = byName({ factory: namedMacie2, actions });
