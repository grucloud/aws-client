import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { opensearch as namedOpensearch } from "./opensearch.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const opensearch = byName({ factory: namedOpensearch, actions });
