import { all, and, eq, get, not, pipe, switchCase } from "riocuru";
import { client, partition, suffixOf } from "@grucloud/aws-client-core";
import { model } from "./operations.js";
export * from "./operations.js";

// IAM is global: one region serves and signs all the regions of a partition.
const signingRegion = pipe(partition, get("globalRegion"));

// What follows iam or iam-fips in the name of the host: the usual endpoint, then the ones of
// FIPS, of dual-stack, and of both
const LABELS = {
  "us-east-1": ["", "", "global.", "global."],
  "cn-north-1": ["cn-north-1.", "", "global.", ""],
  "eusc-de-east-1": ["eusc-de-east-1.", "", "global.", ""],
  "us-iso-east-1": ["us-iso-east-1.", "us-iso-east-1.", "", ""],
  "us-isob-east-1": ["us-isob-east-1.", "us-isob-east-1.", "", ""],
  "eu-isoe-west-1": ["eu-isoe-west-1.", "", "", ""],
  "us-isof-south-1": ["us-isof-south-1.", "", "", ""],
  "us-gov-west-1": ["us-gov.", "us-gov.", "us-gov.", "us-gov."],
};

const indexOf = ({ useFipsEndpoint, useDualstackEndpoint }) =>
  Number(useFipsEndpoint) + 2 * Number(useDualstackEndpoint);

const labelOf = pipe(
  all({ region: pipe(get("region"), signingRegion), index: indexOf }),
  ({ region, index }) => LABELS[region][index],
);

const nameOf = pipe(
  all({
    isFips: get("useFipsEndpoint"),
    isGov: pipe(get("region"), signingRegion, eq("us-gov-west-1")),
  }),
  switchCase(and(get("isFips"), not(get("isGov"))), "iam-fips", "iam"),
);

const endpointForRegion = pipe(
  all({ name: nameOf, label: labelOf, suffix: suffixOf }),
  ({ name, label, suffix }) => `https://${name}.${label}${suffix}`,
);

export const iam = client({
  service: "iam",
  model,
  endpointForRegion,
  signingRegion,
});
