import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { codepipeline as namedCodePipeline } from "./codepipeline.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const codepipeline = byName({ factory: namedCodePipeline, actions });
