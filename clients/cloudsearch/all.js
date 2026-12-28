import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { cloudsearch as namedCloudsearch } from "./cloudsearch.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const cloudsearch = byName({ factory: namedCloudsearch, actions });
