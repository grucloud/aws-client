import { client } from "@grucloud/aws-client-core";
import { model } from "./operations.js";
export * from "./operations.js";

export const redshiftServerless = client({
  service: "redshift-serverless",
  model,
});
