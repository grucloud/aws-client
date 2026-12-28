import { client } from "@grucloud/aws-client-core";
import { assign } from "riocuru";
import { model } from "./operations.js";
export * from "./operations.js";

// Without this header, API Gateway answers with HAL, which has other fields.
const adapter = () => () =>
  assign({ extraHeaders: () => ({ accept: "application/json" }) });

export const apiGateway = client({
  service: "api-gateway",
  signingName: "apigateway",
  model,
  adapter,
});
