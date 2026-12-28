import { client } from "@grucloud/aws-client-core";
import { model } from "./operations.js";
export * from "./operations.js";

export const serviceCatalog = client({
  service: "service-catalog",
  model,
  signingName: "servicecatalog",
});
