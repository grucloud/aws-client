import { client } from "@grucloud/aws-client-core";
import { model } from "./operations.js";
export * from "./operations.js";

export const apigatewayv2 = client({
  service: "apigatewayv2",
  signingName: "apigateway",
  model,
});
