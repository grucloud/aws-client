import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { signer as namedSigner } from "./signer.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const signer = byName({ factory: namedSigner, actions });
