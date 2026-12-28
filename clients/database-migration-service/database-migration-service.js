import { client, endpointFor, partition } from "@grucloud/aws-client-core";
import { and, get, isIn, not, pipe, set, when } from "riocuru";
import { model } from "./operations.js";
export * from "./operations.js";

const FIPS_NATIVE = ["us-gov-", "us-iso-", "us-isob-"];

const isNativeFips = and(
  pipe(get("region"), partition, get("prefix"), isIn(FIPS_NATIVE)),
  not(get("useDualstackEndpoint")),
);

export const databaseMigrationService = client({
  service: "database-migration-service",
  model,
  signingName: "dms",
  endpointForRegion: pipe(
    when(isNativeFips, set("useFipsEndpoint", false)),
    endpointFor({ service: "dms" }),
  ),
});
