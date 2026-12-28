import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { route53resolver as namedRoute53Resolver } from "./route53resolver.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const route53resolver = byName({
  factory: namedRoute53Resolver,
  actions,
});
