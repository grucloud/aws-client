import { client } from "@grucloud/aws-client-core";
import { model } from "./operations.js";
export * from "./operations.js";

export const ssmIncidents = client({ service: "ssm-incidents", model });
