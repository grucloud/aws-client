import { client, endpointFor } from "@grucloud/aws-client-core";
import { and, eq, get, not, pipe, set, when } from "riocuru";
import { model } from "./operations.js";
export * from "./operations.js";

const isGovWestPlain = and(
  eq(get("region"), "us-gov-west-1"),
  not(get("useDualstackEndpoint")),
);

export const databrew = client({
  service: "databrew",
  model,
  endpointForRegion: pipe(
    when(isGovWestPlain, set("useFipsEndpoint", false)),
    endpointFor({ service: "databrew" }),
  ),
});
