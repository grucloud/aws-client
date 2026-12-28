import { client, endpointFor } from "@grucloud/aws-client-core";
import { model } from "./operations.js";
export * from "./operations.js";

export const appstream = client({
  service: "appstream",
  model,
  endpointForRegion: endpointFor({ service: "appstream2" }),
});
