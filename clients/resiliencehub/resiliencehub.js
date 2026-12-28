import { client } from "@grucloud/aws-client-core";
import { model } from "./operations.js";
export * from "./operations.js";

export const resiliencehub = client({ service: "resiliencehub", model });
