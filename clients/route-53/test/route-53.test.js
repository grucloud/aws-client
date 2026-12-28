import "../../../test/fakeAwsEnv.js";
import { describe, test } from "node:test";
import { all, forEach, get, map, pick, pipe } from "riocuru";
import * as sdk from "@aws-sdk/client-route-53";
import * as v3 from "@grucloud/aws-client-route-53/v3";
import { bodyText, compareClients } from "../../../test/compareClients.js";
import { createHandler } from "../../../test/answer.js";
import { config, expect } from "../../../test/mock.js";

// What is specific to Route 53, compared with the AWS SDK

// The AWS SDK also has the attributes of the answer, and its lists as they are in the XML.
const describeResult = ({ xmlns: _, Error, ...result }) => ({
  ...result,
  Error: { ...Error, messages: undefined, Errors: undefined },
});

const compare = compareClients({
  v3,
  sdk,
  name: "Route53Client",
  describeRequest: all({
    method: get("method"),
    path: get("path"),
    body: bodyText,
  }),
  describeResult,
});

const change = (record) => ({
  Action: "UPSERT",
  ResourceRecordSet: { Name: "a.example.com", Type: "A", ...record },
});

const alias = (HostedZoneId) =>
  change({
    AliasTarget: {
      HostedZoneId,
      DNSName: "b.example.com",
      EvaluateTargetHealth: false,
    },
  });

const REQUESTS = {
  "the id of a hosted zone": {
    action: "GetHostedZone",
    input: { Id: "/hostedzone/Z1" },
  },
  "an id without prefix": { action: "GetHostedZone", input: { Id: "Z1" } },
  "the id of a change": { action: "GetChange", input: { Id: "/change/C1" } },
  "the id of a delegation set": {
    action: "GetReusableDelegationSet",
    input: { Id: "/delegationset/N1" },
  },
  "the ids of a query": {
    action: "ListHostedZones",
    input: { DelegationSetId: "/delegationset/N1" },
  },
  "the ids of a body": {
    action: "CreateHostedZone",
    input: {
      Name: "example.com",
      CallerReference: "1",
      DelegationSetId: "/delegationset/N1",
    },
  },
  "the ids of the aliases": {
    action: "ChangeResourceRecordSets",
    input: {
      HostedZoneId: "/hostedzone/Z1",
      ChangeBatch: {
        Changes: [
          alias("/hostedzone/Z2"),
          alias("Z3"),
          change({ TTL: 60, ResourceRecords: [{ Value: "192.0.2.1" }] }),
        ],
      },
    },
  },
  "a name with a special character": {
    action: "ListResourceRecordSets",
    input: {
      HostedZoneId: "Z1",
      StartRecordName: "\\052.example.com",
      StartRecordType: "A",
      MaxItems: 2,
    },
  },
};

describe("Route 53 sends the request of the AWS SDK, with", () =>
  pipe(
    REQUESTS,
    Object.entries,
    forEach(([name, request]) =>
      test(name, () =>
        pipe(request, compare, get("requests.length"), expect(1)),
      ),
    ),
  ));

test("Route 53 leaves the prefix of an id out of the path", () =>
  pipe(
    REQUESTS,
    get(["the id of a hosted zone"]),
    compare,
    get("requests.0.path"),
    expect("/2013-04-01/hostedzone/Z1"),
  ));

const xmlns = 'xmlns="https://route53.amazonaws.com/doc/2013-04-01/"';

const error = ({ code, fields = "" }) =>
  `<?xml version="1.0"?><ErrorResponse ${xmlns}><Error><Type>Sender</Type><Code>${code}</Code><Message>reason</Message>${fields}</Error><RequestId>id</RequestId></ErrorResponse>`;

const FAILURES = {
  "an error in ErrorResponse": error({ code: "NoSuchHostedZone" }),
  "an error which is not in the model": error({ code: "AccessDenied" }),
  "an error without its list of messages": error({
    code: "InvalidChangeBatch",
  }),
  "an error with a list of messages": error({
    code: "InvalidChangeBatch",
    fields:
      "<messages><Message>first</Message><Message>second</Message></messages>",
  }),
  "an error with a list of structures": error({
    code: "ProtectionAlreadyExists",
    fields: "<Errors></Errors>",
  }),
};

const failWith = (body) =>
  compare({
    action: "ListHostedZones",
    input: {},
    answer: { statusCode: 400, body },
  });

describe("Route 53 reads as the AWS SDK does", () =>
  pipe(
    FAILURES,
    Object.entries,
    forEach(([name, body]) => test(name, () => failWith(body))),
  ));

test("Route 53 names the messages of an InvalidChangeBatch", () =>
  pipe(
    FAILURES,
    get(["an error with a list of messages"]),
    failWith,
    get("result"),
    pick(["type", "messages"]),
    expect({ type: "InvalidChangeBatch", messages: ["first", "second"] }),
  ));

const source = (status) =>
  `<R ${xmlns}><HealthCheckSource><HealthCheckSourceStatus>${status}</HealthCheckSourceStatus></HealthCheckSource></R>`;

const missingSource = error({ code: "NoSuchHealthCheckSource" });

const synced = `<R ${xmlns}><ChangeInfo><Status>INSYNC</Status></ChangeInfo></R>`;

const WAITERS = [
  ["ResourceRecordSetsChanged", 200, synced, "SUCCESS"],
  ["HealthCheckSourceCreated", 200, source("CREATE_COMPLETED"), "SUCCESS"],
  ["HealthCheckSourceCreated", 200, source("CREATE_FAILED"), "FAILURE"],
  ["HealthCheckSourceDeleted", 404, missingSource, "SUCCESS"],
  ["HealthCheckSourceDeleted", 200, source("DELETE_FAILED"), "FAILURE"],
];

const waitWith =
  ({ name, body, statusCode }) =>
  (library) =>
    pipe(
      { requests: [], body, statusCode },
      createHandler,
      (requestHandler) =>
        new library.Route53Client({
          ...config,
          maxAttempts: 1,
          requestHandler,
        }),
      (client) =>
        library["waitFor" + name](
          { client, minDelay: 1, maxDelay: 1, maxWaitTime: 3 },
          { Id: "Z1", HealthCheckSourceId: "Z1" },
        ),
      get("state"),
    );

describe("Route 53 waits as the AWS SDK does, for", () =>
  pipe(
    WAITERS,
    forEach(([name, statusCode, body, state]) =>
      test(`${name}: ${state}`, () =>
        pipe(
          [v3, sdk],
          map(waitWith({ name, body, statusCode })),
          expect([state, state]),
        )),
    ),
  ));
