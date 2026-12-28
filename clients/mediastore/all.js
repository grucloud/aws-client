import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { mediastore as namedMediaStore } from "./mediastore.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const mediastore = byName({ factory: namedMediaStore, actions });
