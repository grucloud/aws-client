import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { networkmanager as namedNetworkmanager } from "./networkmanager.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const networkmanager = byName({ factory: namedNetworkmanager, actions });
