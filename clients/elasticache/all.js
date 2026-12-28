import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { elasticache as namedElasticache } from "./elasticache.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const elasticache = byName({ factory: namedElasticache, actions });
