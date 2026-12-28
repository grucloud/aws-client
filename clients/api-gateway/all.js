import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { apiGateway as namedAPIGateway } from "./api-gateway.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const apiGateway = byName({ factory: namedAPIGateway, actions });
