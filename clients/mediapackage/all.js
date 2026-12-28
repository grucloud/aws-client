import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { mediapackage as namedMediapackage } from "./mediapackage.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const mediapackage = byName({ factory: namedMediapackage, actions });
