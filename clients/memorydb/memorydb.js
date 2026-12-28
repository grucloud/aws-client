import { client, endpointFor } from "@grucloud/aws-client-core";
import { model } from "./operations.js";
export * from "./operations.js";

export const memorydb = client({
  service: "memorydb",
  model,
  endpointForRegion: endpointFor({ service: "memory-db" }),
});
