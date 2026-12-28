import { client } from "@grucloud/aws-client-core";
import { model } from "./operations.js";
export * from "./operations.js";

export const fis = client({ service: "fis", model, isGovFips: true });
