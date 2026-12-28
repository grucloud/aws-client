import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { medialive as namedMedialive } from "./medialive.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const medialive = byName({ factory: namedMedialive, actions });
