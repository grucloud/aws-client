import { client } from "@grucloud/aws-client-core";
import { model } from "./operations.js";
export * from "./operations.js";

export const keyspaces = client({
  service: "keyspaces",
  model,
  signingName: "cassandra",
  isGovFips: true,
});
