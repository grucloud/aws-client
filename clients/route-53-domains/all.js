import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { route53Domains as namedRoute53Domains } from "./route-53-domains.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const route53Domains = byName({ factory: namedRoute53Domains, actions });
