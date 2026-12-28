import { client, endpointFor } from "@grucloud/aws-client-core";
import { model } from "./operations.js";
export * from "./operations.js";

export const sesv2 = client({
  service: "sesv2",
  model,
  signingName: "ses",
  endpointForRegion: endpointFor({ service: "email" }),
});
