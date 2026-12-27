import test from "node:test";
import { pipe, get } from "riocuru";
import { iam } from "@grucloud/aws-client-iam";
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
    "GetCredentialReport",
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
    "ListUsers",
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
    "GetAccountSummary",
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
