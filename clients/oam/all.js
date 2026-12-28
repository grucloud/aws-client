import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { oam as namedOam } from "./oam.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const oam = byName({ factory: namedOam, actions });
