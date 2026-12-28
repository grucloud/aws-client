import { client } from "@grucloud/aws-client-core";
import { model } from "./operations.js";
export * from "./operations.js";

export const storageGateway = client({
  service: "storage-gateway",
  model,
  signingName: "storagegateway",
});
