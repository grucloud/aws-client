import { client } from "@grucloud/aws-client-core";
import { model } from "./operations.js";
export * from "./operations.js";

export const emrServerless = client({ service: "emr-serverless", model });
