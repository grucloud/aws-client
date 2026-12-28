import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { lexModelsV2 as namedLexModelsV2 } from "./lex-models-v2.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const lexModelsV2 = byName({ factory: namedLexModelsV2, actions });
