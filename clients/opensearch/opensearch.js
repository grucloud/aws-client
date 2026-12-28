import { client, endpointFor, partition } from "@grucloud/aws-client-core";
import { and, get, isIn, not, pipe, switchCase } from "riocuru";
import { model } from "./operations.js";
export * from "./operations.js";

const AOS_PARTITIONS = ["", "cn-", "us-gov-"];

const isAosDualstack = and(
  pipe(get("region"), partition, get("prefix"), isIn(AOS_PARTITIONS)),
  get("useDualstackEndpoint"),
  not(get("useFipsEndpoint")),
);

export const opensearch = client({
  service: "opensearch",
  model,
  signingName: "es",
  endpointForRegion: switchCase(
    isAosDualstack,
    endpointFor({ service: "aos" }),
    endpointFor({ service: "es" }),
  ),
});
