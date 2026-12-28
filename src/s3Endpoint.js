import {
  all,
  and,
  assign,
  callProp,
  get,
  not,
  or,
  pipe,
  switchCase,
  when,
} from "riocuru";
import { endpointError } from "./endpoint.js";
import { partition } from "./partitions.js";
import { isDirectoryName } from "./directoryBuckets.js";
import { isHostName } from "./restXmlUrl.js";

// S3 has other names for its FIPS and dual-stack endpoints, and an accelerated one.

const suffixOf = pipe(get("region"), partition, get("suffix"));

const namesOf = all({
  suffix: suffixOf,
  region: get("region"),
  fips: switchCase(get("useFipsEndpoint"), "-fips", ""),
  dualstack: switchCase(get("useDualstackEndpoint"), ".dualstack", ""),
});

export const endpointForRegion = pipe(
  namesOf,
  ({ fips, dualstack, region, suffix }) =>
    `https://s3${fips}${dualstack}.${region}.${suffix}`,
);

const isChina = pipe(get("region"), callProp("startsWith", "cn-"));

// The message of the error of the AWS SDK, or undefined
export const checkEndpoint = switchCase(
  and(get("useAccelerateEndpoint"), get("useFipsEndpoint")),
  "Accelerate cannot be used with FIPS",
  and(get("endpoint"), get("useDualstackEndpoint")),
  "Cannot set dual-stack in combination with a custom endpoint.",
  and(get("endpoint"), get("useFipsEndpoint")),
  "A custom endpoint cannot be combined with FIPS",
  and(get("endpoint"), get("useAccelerateEndpoint")),
  "A custom endpoint cannot be combined with S3 Accelerate",
  and(get("useFipsEndpoint"), isChina),
  "Partition does not support FIPS",
  undefined,
);

const accelerateUrl = pipe(
  namesOf,
  ({ dualstack, suffix }) =>
    new URL(`https://s3-accelerate${dualstack}.${suffix}`),
);

const bucketOf = get("input.Bucket");

// The requests for a bucket go through the nearest location of CloudFront.
export const accelerate = when(
  and(get("useAccelerateEndpoint"), bucketOf),
  switchCase(
    pipe(bucketOf, isDirectoryName),
    pipe(() => "S3Express does not support S3 Accelerate.", endpointError),
    or(get("isCustom"), not(pipe(bucketOf, isHostName))),
    pipe(
      () => "Path-style addressing cannot be used with S3 Accelerate",
      endpointError,
    ),
    isChina,
    pipe(() => "S3 Accelerate cannot be used in this region", endpointError),
    assign({ url: accelerateUrl }),
  ),
);
