import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { networkFirewall as namedNetworkFirewall } from "./network-firewall.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const networkFirewall = byName({
  factory: namedNetworkFirewall,
  actions,
});
