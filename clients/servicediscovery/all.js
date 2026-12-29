import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { servicediscovery as namedServiceDiscovery } from "./servicediscovery.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(Object.keys(actions));

export const servicediscovery = byName({
  factory: namedServiceDiscovery,
  actions,
});
