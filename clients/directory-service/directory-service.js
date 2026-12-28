import { client } from "@grucloud/aws-client-core";
import { model } from "./operations.js";
export * from "./operations.js";

export const directoryService = client({
  service: "directory-service",
  model,
  signingName: "ds",
});
