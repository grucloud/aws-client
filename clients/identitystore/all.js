import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { identitystore as namedIdentitystore } from "./identitystore.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const identitystore = byName({ factory: namedIdentitystore, actions });
