import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { iam as namedIAM } from "./iam.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const iam = byName({ factory: namedIAM, actions });
