import test from "node:test";
import { pipe, all, applyTo, get, forEach } from "riocuru";
import {
  iam,
  GetAccountSummary,
  GetCredentialReport,
  ListUsers,
} from "@grucloud/aws-client-iam";
import { config, expect, mock } from "../../../test/mock.js";

const report = iam({
  ...config,
  fetch: mock({
    host: "iam.amazonaws.com",
    scope: "/us-east-1/iam/aws4_request",
    params: { Action: "GetCredentialReport", Version: "2010-05-08" },
    xml: "<GetCredentialReportResponse><GetCredentialReportResult><Content>YQ==</Content></GetCredentialReportResult></GetCredentialReportResponse>",
  }),
});

test("IAM global endpoint, signing region and binary data", () =>
  pipe(
    GetCredentialReport,
    report,
    get("Content"),
    expect(new Uint8Array([97])),
  ));

const listUsers = iam({
  ...config,
  fetch: mock({
    host: "iam.amazonaws.com",
    scope: "/us-east-1/iam/aws4_request",
    params: {
      Action: "ListUsers",
      Version: "2010-05-08",
      MaxItems: "1",
      Marker: "a+b",
    },
    xml: "<ListUsersResponse><ListUsersResult><Users><member><UserName>alice</UserName></member></Users><IsTruncated>true</IsTruncated><Marker>next</Marker></ListUsersResult><ResponseMetadata><RequestId>iam-id</RequestId></ResponseMetadata></ListUsersResponse>",
  }),
});

test("IAM ListUsers preserves pagination tokens and decodes users", () =>
  pipe(
    ListUsers,
    (action) => listUsers(action, { MaxItems: 1, Marker: "a+b" }),
    expect({
      Users: [{ UserName: "alice" }],
      IsTruncated: true,
      Marker: "next",
      $metadata: { requestId: "iam-id", httpStatusCode: 200 },
    }),
  ));

test("IAM GetAccountSummary decodes the numbers of a map", () =>
  pipe(
    GetAccountSummary,
    iam({
      ...config,
      fetch: () =>
        new Response(
          "<GetAccountSummaryResponse><GetAccountSummaryResult><SummaryMap><entry><key>Users</key><value>7</value></entry></SummaryMap></GetAccountSummaryResult></GetAccountSummaryResponse>",
        ),
    }),
    get("SummaryMap"),
    expect({ Users: 7 }),
  ));

const mockListUsers = ({ host, signingRegion }) =>
  mock({
    host,
    scope: `/${signingRegion}/iam/aws4_request`,
    params: { Action: "ListUsers", Version: "2010-05-08" },
    xml: "<ListUsersResponse><ListUsersResult/></ListUsersResponse>",
  });

const listsIn = pipe(
  all({ region: get("region"), fetch: mockListUsers }),
  (options) => ({ ...config, ...options }),
  iam,
  applyTo(ListUsers),
);

// From the endpoint tests of the Smithy model
const endpoints = [
  {
    region: "cn-northwest-1",
    host: "iam.cn-north-1.amazonaws.com.cn",
    signingRegion: "cn-north-1",
  },
  {
    region: "us-gov-east-1",
    host: "iam.us-gov.amazonaws.com",
    signingRegion: "us-gov-west-1",
  },
  {
    region: "eusc-de-east-1",
    host: "iam.eusc-de-east-1.amazonaws.eu",
    signingRegion: "eusc-de-east-1",
  },
  {
    region: "us-iso-west-1",
    host: "iam.us-iso-east-1.c2s.ic.gov",
    signingRegion: "us-iso-east-1",
  },
  {
    region: "us-isob-east-1",
    host: "iam.us-isob-east-1.sc2s.sgov.gov",
    signingRegion: "us-isob-east-1",
  },
  {
    region: "eu-isoe-west-1",
    host: "iam.eu-isoe-west-1.cloud.adc-e.uk",
    signingRegion: "eu-isoe-west-1",
  },
  {
    region: "us-isof-south-1",
    host: "iam.us-isof-south-1.csp.hci.ic.gov",
    signingRegion: "us-isof-south-1",
  },
];

test("IAM endpoint and signing region of each partition", () =>
  pipe(endpoints, forEach(listsIn)));
