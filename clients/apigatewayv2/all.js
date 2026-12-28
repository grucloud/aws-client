import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { apigatewayv2 as namedApiGatewayV2 } from "./apigatewayv2.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const apigatewayv2 = byName({ factory: namedApiGatewayV2, actions });
