import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { codecommit as namedCodeCommit } from "./codecommit.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const codecommit = byName({ factory: namedCodeCommit, actions });
