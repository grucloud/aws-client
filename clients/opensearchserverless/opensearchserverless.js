import { client } from "@grucloud/aws-client-core";
import { model } from "./operations.js";
export * from "./operations.js";

export const opensearchserverless = client({
  service: "opensearchserverless",
  model,
  signingName: "aoss",
});
