import { client, endpointFor, partition } from "@grucloud/aws-client-core";
import { and, eq, get, not, or, pipe, set, when } from "riocuru";
import { model } from "./operations.js";
export * from "./operations.js";

const suffix = pipe(get("region"), partition, get("suffix"));

// These partitions serve IPv6 on the usual endpoint, China only without FIPS.
const isAlreadyDualstack = or(
  eq(suffix, "amazonaws.com"),
  and(eq(suffix, "amazonaws.com.cn"), not(get("useFipsEndpoint"))),
);

export const secretsManager = client({
  service: "secrets-manager",
  signingName: "secretsmanager",
  model,
  endpointForRegion: pipe(
    when(isAlreadyDualstack, set("useDualstackEndpoint", false)),
    endpointFor({ service: "secretsmanager" }),
  ),
});
