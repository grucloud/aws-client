import { client } from "@grucloud/aws-client-core";
import { model } from "./operations.js";
export * from "./operations.js";

export const acmPca = client({ service: "acm-pca", model, isGovFips: true });
