import { client } from "@grucloud/aws-client-core";
import { model } from "./operations.js";
export * from "./operations.js";

export const configService = client({
  service: "config-service",
  model,
  signingName: "config",
  isGovFips: true,
});
