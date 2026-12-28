import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { directConnect as namedDirectConnect } from "./direct-connect.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const directConnect = byName({ factory: namedDirectConnect, actions });
