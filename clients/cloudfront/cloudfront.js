import { client, globalRegionOf, suffixOf } from "@grucloud/aws-client-core";
import { all, and, eq, get, not, or, pipe, switchCase } from "riocuru";
import { model } from "./operations.js";
export * from "./operations.js";

const globalRegion = pipe(get("region"), globalRegionOf);

// What precedes the suffix of the partition in the name of the host
const labelOf = switchCase(
  and(eq(globalRegion, "cn-northwest-1"), not(get("useDualstackEndpoint"))),
  "cn-northwest-1.",
  and(
    get("useDualstackEndpoint"),
    or(
      eq(globalRegion, "us-east-1"),
      and(eq(globalRegion, "eusc-de-east-1"), not(get("useFipsEndpoint"))),
    ),
  ),
  "global.",
  "",
);

// CloudFront is global: one region serves and signs all the regions of a partition.
export const cloudfront = client({
  service: "cloudfront",
  model,
  endpointForRegion: pipe(
    all({
      name: switchCase(get("useFipsEndpoint"), "cloudfront-fips", "cloudfront"),
      label: labelOf,
      suffix: suffixOf,
    }),
    ({ name, label, suffix }) => `https://${name}.${label}${suffix}`,
  ),
  signingRegion: globalRegionOf,
});
