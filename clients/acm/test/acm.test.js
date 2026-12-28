import "../../../test/fakeAwsEnv.js";
import { describe, test } from "node:test";
import { flatMap, forEach, omit, pipe } from "riocuru";
import * as sdk from "@aws-sdk/client-acm";
import * as v3 from "@grucloud/aws-client-acm/v3";
import { compareClients } from "../../../test/compareClients.js";

// The three endpoints of ACM, compared with the ones of the AWS SDK

const compare = compareClients({
  v3,
  sdk,
  name: "ACMClient",
  // Our EndpointError is an Error with this name.
  describeResult: omit(["type"]),
  describeRequest: ({ protocol, hostname, path, headers }) => [
    `${protocol}//${hostname}${path}`,
    headers.authorization.replace(/.*Credential=\w+\/\d+\/([^,]+),.*/, "$1"),
  ],
});

const INPUTS = {
  ListCertificates: {},
  ListAcmeEndpoints: {},
  GetInventoryConfiguration: {},
};

const REGIONS = [
  "us-east-1",
  "us-gov-west-1",
  "cn-north-1",
  "eusc-de-east-1",
  "us-iso-east-1",
];

const SETTINGS = [
  {},
  { useFipsEndpoint: true },
  { useDualstackEndpoint: true },
  { useFipsEndpoint: true, useDualstackEndpoint: true },
  { endpoint: "http://localhost:4566" },
  { endpoint: "http://localhost:4566", useFipsEndpoint: true },
  { endpoint: "http://localhost:4566", useDualstackEndpoint: true },
];

const toOptions = (region) =>
  SETTINGS.map((settings) => ({ region, ...settings }));

describe("ACM uses the endpoint of the AWS SDK for", () =>
  pipe(
    INPUTS,
    Object.entries,
    forEach(([action, input]) =>
      test(action, () =>
        pipe(
          REGIONS,
          flatMap(toOptions),
          forEach((options) =>
            compare({ action, input, options, answer: { body: "{}" } }),
          ),
        ),
      ),
    ),
  ));
