import { client, endpointFor, partition } from "@grucloud/aws-client-core";
import { and, eq, get, not, pipe, switchCase } from "riocuru";
import { model } from "./operations.js";
export * from "./operations.js";

const isAwsDualstack = and(
  pipe(get("region"), partition, get("prefix"), eq("")),
  get("useDualstackEndpoint"),
  not(get("useFipsEndpoint")),
);

export const mediatailor = client({
  service: "mediatailor",
  model,
  endpointForRegion: switchCase(
    isAwsDualstack,
    endpointFor({ service: "mediatailor" }),
    endpointFor({ service: "api.mediatailor" }),
  ),
});
