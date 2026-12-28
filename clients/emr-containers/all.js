import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { emrContainers as namedEMRContainers } from "./emr-containers.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const emrContainers = byName({ factory: namedEMRContainers, actions });
