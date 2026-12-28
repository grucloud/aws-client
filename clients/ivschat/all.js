import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { ivschat as namedIvschat } from "./ivschat.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const ivschat = byName({ factory: namedIvschat, actions });
