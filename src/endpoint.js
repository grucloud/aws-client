import {
  all,
  and,
  callProp,
  get,
  not,
  pipe,
  reject,
  switchCase,
} from "riocuru";
import { partition } from "./partitions.js";

// The endpoints of the services, with the settings of the AWS SDK: { region, useFipsEndpoint,
// useDualstackEndpoint }

export const endpointError = (message) =>
  reject(Object.assign(new Error(message), { name: "EndpointError" }));

export const suffixOf = pipe(
  all({
    partition: pipe(get("region"), partition),
    isDualstack: get("useDualstackEndpoint"),
  }),
  switchCase(
    get("isDualstack"),
    get("partition.dualstackSuffix"),
    get("partition.suffix"),
  ),
);

const isGov = pipe(get("region"), callProp("startsWith", "us-gov-"));

// { service: "sns", isGovFips } => the settings => https://sns-fips.us-east-1.amazonaws.com
// isGovFips: in GovCloud, the usual endpoint of the service is already the FIPS one.
export const endpointFor = ({ service, isGovFips = false }) =>
  pipe(
    all({
      region: get("region"),
      suffix: suffixOf,
      fips: switchCase(
        not(get("useFipsEndpoint")),
        "",
        and(() => isGovFips, isGov, not(get("useDualstackEndpoint"))),
        "",
        "-fips",
      ),
    }),
    ({ region, suffix, fips }) =>
      `https://${service}${fips}.${region}.${suffix}`,
  );

// The message of the error of the AWS SDK, or undefined
export const checkEndpoint = switchCase(
  not(get("endpoint")),
  undefined,
  get("useFipsEndpoint"),
  "Invalid Configuration: FIPS and custom endpoint are not supported",
  get("useDualstackEndpoint"),
  "Invalid Configuration: Dualstack and custom endpoint are not supported",
  undefined,
);
