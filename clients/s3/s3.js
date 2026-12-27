import { client, presigner } from "@grucloud/aws-client-core";
import { directoryBuckets } from "@grucloud/aws-client-core/directoryBuckets";
import { CreateSession, model } from "./operations.js";
export * from "./operations.js";

const definition = {
  service: "s3",
  model,
  directory: directoryBuckets(CreateSession),
};

export const s3 = client(definition);

// The same as s3, but gives the signed URL of the request
export const s3Presigner = presigner(definition);
