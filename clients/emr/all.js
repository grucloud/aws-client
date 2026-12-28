import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { emr as namedEmr } from "./emr.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const emr = byName({ factory: namedEmr, actions });
