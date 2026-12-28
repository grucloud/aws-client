import { all, and, eq, get, not, pipe, switchCase } from "riocuru";
import {
  client,
  globalRegionOf,
  partition,
  suffixOf,
} from "@grucloud/aws-client-core";
import { model } from "./operations.js";
export * from "./operations.js";

// Budgets is global: one region serves and signs all the regions of a partition.
const LABELS = {
  "us-east-1": ["", "", "us-east-1.", ""],
  "cn-northwest-1": ["", "", "", ""],
  "us-gov-west-1": ["", "", "", ""],
  "eusc-de-east-1": ["eusc-de-east-1.", "", "eusc-de-east-1.", ""],
  "us-iso-east-1": ["", "", "", ""],
  "us-isob-east-1": ["global.", "", "", ""],
  "eu-isoe-west-1": ["global.", "", "", ""],
  "us-isof-south-1": ["global.", "", "", ""],
};

const indexOf = ({ useFipsEndpoint, useDualstackEndpoint }) =>
  Number(useFipsEndpoint) + 2 * Number(useDualstackEndpoint);

const labelOf = pipe(
  all({ region: pipe(get("region"), globalRegionOf), index: indexOf }),
  ({ region, index }) => LABELS[region][index],
);

const isEuscPlain = and(
  pipe(get("region"), globalRegionOf, eq("eusc-de-east-1")),
  not(get("useFipsEndpoint")),
);

const hostSuffix = switchCase(
  isEuscPlain,
  pipe(get("region"), partition, get("dualstackSuffix")),
  suffixOf,
);

const nameOf = switchCase(get("useFipsEndpoint"), "budgets-fips", "budgets");

const endpointForRegion = pipe(
  all({ name: nameOf, label: labelOf, suffix: hostSuffix }),
  ({ name, label, suffix }) => `https://${name}.${label}${suffix}`,
);

export const budgets = client({
  service: "budgets",
  model,
  endpointForRegion,
  signingRegion: globalRegionOf,
});
