import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { databrew as namedDatabrew } from "./databrew.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const databrew = byName({ factory: namedDatabrew, actions });
