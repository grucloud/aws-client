import { client, endpointFor } from "@grucloud/aws-client-core";
import { model } from "./operations.js";
export * from "./operations.js";

export const kinesisVideo = client({
  service: "kinesis-video",
  model,
  signingName: "kinesisvideo",
  endpointForRegion: endpointFor({ service: "kinesisvideo" }),
});
