import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { redshift as namedRedshift } from "./redshift.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const redshift = byName({ factory: namedRedshift, actions });
