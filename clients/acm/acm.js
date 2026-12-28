import { client, endpointError, endpointFor } from "@grucloud/aws-client-core";
import {
  assign,
  callProp,
  get,
  identity,
  noop,
  pipe,
  set,
  switchCase,
  unless,
} from "riocuru";
import { model } from "./operations.js";
export * from "./operations.js";

const isAbout = (words) => pipe(get("action"), callProp("match", words));

const noFips = () =>
  endpointError("FIPS endpoints are not available for ACME operations");

// These endpoints only have a dual-stack name.
const urlOf = (service) =>
  assign({
    url: pipe(
      set("useDualstackEndpoint", true),
      endpointFor({ service }),
      (endpoint) => new URL(endpoint),
    ),
  });

// The operations of ACME and of the inventory have their own endpoints in each region.
const useOwnEndpoint = switchCase(
  isAbout(/Acme/),
  switchCase(get("useFipsEndpoint"), noFips, urlOf("acm-acme")),
  isAbout(/Member|Inventory/),
  urlOf("acm-inventory"),
  identity,
);

export const acm = client({
  service: "acm",
  model,
  isGovFips: true,
  // Unlike the other services, ACM takes an endpoint whatever the other settings are.
  check: noop,
  adapter: () => () => unless(get("isEndpoint"), useOwnEndpoint),
});
