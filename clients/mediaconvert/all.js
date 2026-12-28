import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { mediaconvert as namedMediaconvert } from "./mediaconvert.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const mediaconvert = byName({ factory: namedMediaconvert, actions });
