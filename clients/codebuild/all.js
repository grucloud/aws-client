import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { codebuild as namedCodeBuild } from "./codebuild.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(Object.keys(actions));

export const codebuild = byName({ factory: namedCodeBuild, actions });
