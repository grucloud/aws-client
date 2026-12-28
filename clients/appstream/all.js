import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { appstream as namedAppStream } from "./appstream.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const appstream = byName({ factory: namedAppStream, actions });
