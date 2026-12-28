import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { docdbElastic as namedDocdbElastic } from "./docdb-elastic.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const docdbElastic = byName({ factory: namedDocdbElastic, actions });
