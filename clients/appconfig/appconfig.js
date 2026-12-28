import { client } from "@grucloud/aws-client-core";
import { model } from "./operations.js";
export * from "./operations.js";

export const appconfig = client({
  service: "appconfig",
  model,
  isGovFips: true,
});
