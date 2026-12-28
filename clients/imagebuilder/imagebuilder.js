import { client } from "@grucloud/aws-client-core";
import { model } from "./operations.js";
export * from "./operations.js";

export const imagebuilder = client({
  service: "imagebuilder",
  model,
  isGovFips: true,
});
