import { client } from "@grucloud/aws-client-core";
import { model } from "./operations.js";
export * from "./operations.js";

export const comprehend = client({ service: "comprehend", model });
