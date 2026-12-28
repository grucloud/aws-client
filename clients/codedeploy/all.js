import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { codedeploy as namedCodeDeploy } from "./codedeploy.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const codedeploy = byName({ factory: namedCodeDeploy, actions });
