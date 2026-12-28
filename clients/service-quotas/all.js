import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { serviceQuotas as namedServiceQuotas } from "./service-quotas.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const serviceQuotas = byName({ factory: namedServiceQuotas, actions });
