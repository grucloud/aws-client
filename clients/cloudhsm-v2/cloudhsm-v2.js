import { client, endpointFor } from "@grucloud/aws-client-core";
import { model } from "./operations.js";
export * from "./operations.js";

export const cloudhsmV2 = client({
  service: "cloudhsm-v2",
  model,
  signingName: "cloudhsm",
  endpointForRegion: endpointFor({ service: "cloudhsmv2" }),
});
