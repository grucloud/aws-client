import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { ecr as namedECR } from "./ecr.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const ecr = byName({ factory: namedECR, actions });
