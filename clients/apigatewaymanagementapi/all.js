import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { apigatewaymanagementapi as namedApiGatewayManagementApi } from "./apigatewaymanagementapi.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const apigatewaymanagementapi = byName({ factory: namedApiGatewayManagementApi, actions });
