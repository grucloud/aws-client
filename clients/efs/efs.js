import { client, endpointFor, partition } from "@grucloud/aws-client-core";
import { and, get, isIn, pipe, switchCase } from "riocuru";
import { model } from "./operations.js";
export * from "./operations.js";

const EFS_PARTITIONS = ["", "us-gov-", "cn-"];

const isEfsDualstack = and(
  get("useDualstackEndpoint"),
  pipe(get("region"), partition, get("prefix"), isIn(EFS_PARTITIONS)),
);

export const efs = client({
  service: "efs",
  model,
  signingName: "elasticfilesystem",
  endpointForRegion: switchCase(
    isEfsDualstack,
    endpointFor({ service: "efs" }),
    endpointFor({ service: "elasticfilesystem" }),
  ),
});
