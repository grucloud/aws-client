import { client } from "@grucloud/aws-client-core";
import { model } from "./operations.js";
export * from "./operations.js";

export const resourceGroups = client({
  service: "resource-groups",
  model,
  isGovFips: true,
});
