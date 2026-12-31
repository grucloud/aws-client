import "../../../test/fakeAwsEnv.js";
import { describe, test } from "node:test";
import {
  all,
  assign,
  callProp,
  filter,
  flatMap,
  forEach,
  get,
  last,
  pipe,
  tap,
  when,
} from "riocuru";
import * as sdk from "@aws-sdk/client-rds";
import * as v3 from "@grucloud/aws-client-rds/v3";
import { bodyText, compareClients } from "../../../test/compareClients.js";
import { config, expect } from "../../../test/mock.js";

// The URL that RDS uses to copy from another region, compared with the one of the AWS SDK

const describeUrl = pipe(
  (text) => new URL(text),
  all({
    address: ({ origin, pathname }) => origin + pathname,
    // Their order does not matter. The AWS SDK has KmsKeyId without a value when it is missing.
    parameters: pipe(
      ({ searchParams }) => [...searchParams],
      filter(last),
      callProp("sort"),
    ),
  }),
);

const describeRequest = pipe(
  bodyText,
  (body) => new URLSearchParams(body),
  callProp("get", "PreSignedUrl"),
  when(Boolean, describeUrl),
);

const compare = compareClients({
  v3,
  sdk,
  name: "RDSClient",
  describeRequest,
});

const TIME = { apis: ["Date"], now: 1.7e12 };

const send = pipe(
  assign({
    answer: ({ action }) => ({
      body: `<${action}Response><${action}Result/></${action}Response>`,
    }),
  }),
  tap(({ timers }) => timers.enable(TIME)),
  compare,
  get("requests[0]"),
);

const arn = "arn:aws:rds:us-east-1:123456789012:snapshot:one";

const INPUTS = {
  CopyDBSnapshot: {
    SourceDBSnapshotIdentifier: arn,
    TargetDBSnapshotIdentifier: "copy",
  },
  CopyDBClusterSnapshot: {
    SourceDBClusterSnapshotIdentifier: arn,
    TargetDBClusterSnapshotIdentifier: "copy",
  },
  CreateDBCluster: {
    ReplicationSourceIdentifier: arn,
    DBClusterIdentifier: "copy",
    Engine: "aurora-mysql",
  },
  CreateDBInstanceReadReplica: {
    SourceDBInstanceIdentifier: arn,
    DBInstanceIdentifier: "copy",
  },
  StartDBInstanceAutomatedBackupsReplication: { SourceDBInstanceArn: arn },
};

const KmsKeyId = "alias/é (x)";

const credentials = { ...config.credentials, sessionToken: "a+b/c=" };

const toCases = ([action, input]) => [
  { name: action, action, input: { ...input, KmsKeyId } },
  { name: `${action} without a key`, action, input },
  {
    name: `${action} with a session and FIPS`,
    action,
    input: { ...input, KmsKeyId },
    options: { credentials, useFipsEndpoint: true },
  },
];

describe("RDS signs the URL of the other region as the AWS SDK does, for", () =>
  pipe(
    INPUTS,
    Object.entries,
    flatMap(toCases),
    forEach(({ name, ...context }) =>
      test(name, ({ mock: { timers } }) =>
        pipe(
          { ...context, timers },
          send,
          get("address"),
          expect("https://rds.us-east-1.amazonaws.com/"),
        ),
      ),
    ),
  ));

const copy = INPUTS.CopyDBSnapshot;

const UNSIGNED = [
  {
    name: "a source of the same region",
    input: copy,
    options: { region: "us-east-1" },
    expected: null,
  },
  {
    name: "a source without a region",
    input: { ...copy, SourceDBSnapshotIdentifier: "one" },
    expected: null,
  },
  {
    name: "a caller which has its own URL",
    input: { ...copy, PreSignedUrl: "https://example.com/a?b=c" },
    expected: { address: "https://example.com/a", parameters: [["b", "c"]] },
  },
];

describe("RDS signs no URL, as the AWS SDK, for", () =>
  pipe(
    UNSIGNED,
    forEach(({ name, expected, ...context }) =>
      test(name, ({ mock: { timers } }) =>
        pipe(
          { ...context, action: "CopyDBSnapshot", timers },
          send,
          expect(expected),
        ),
      ),
    ),
  ));
