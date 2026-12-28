import { client, endpointFor, partition } from "@grucloud/aws-client-core";
import { and, get, isIn, pipe, switchCase } from "riocuru";
import { model } from "./operations.js";
export * from "./operations.js";

const DETECTIVE_PARTITIONS = ["", "us-gov-"];

const isDetectiveDualstack = and(
  get("useDualstackEndpoint"),
  pipe(get("region"), partition, get("prefix"), isIn(DETECTIVE_PARTITIONS)),
);

export const detective = client({
  service: "detective",
  model,
  endpointForRegion: switchCase(
    isDetectiveDualstack,
    endpointFor({ service: "detective" }),
    endpointFor({ service: "api.detective" }),
  ),
});
