import { pipe } from "riocuru";
import { client, presigner } from "@grucloud/aws-client-core";
import { directoryBuckets } from "@grucloud/aws-client-core/directoryBuckets";
import {
  accelerate,
  checkEndpoint,
  endpointForRegion,
} from "@grucloud/aws-client-core/s3Endpoint";
import { CreateSession, model } from "./operations.js";
export * from "./operations.js";

// One for each client: it keeps the sessions of the directory buckets.
const adapter = pipe(
  directoryBuckets(CreateSession),
  (toDirectory) => (send) => pipe(accelerate, toDirectory(send)),
);

const definition = {
  service: "s3",
  model,
  endpointForRegion,
  check: checkEndpoint,
  adapter,
};

export const s3 = client(definition);

// The same as s3, but gives the signed URL of the request
export const s3Presigner = presigner(definition);
