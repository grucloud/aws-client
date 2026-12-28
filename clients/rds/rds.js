import { client, signQueryUrl } from "@grucloud/aws-client-core";
import {
  all,
  and,
  assign,
  callProp,
  eq,
  filter,
  get,
  isString,
  not,
  pipe,
  when,
} from "riocuru";
import { model } from "./operations.js";
export * from "./operations.js";

// The operations which copy from another region, and the ARN of what they copy
const SOURCES = {
  CopyDBSnapshot: "SourceDBSnapshotIdentifier",
  CreateDBInstanceReadReplica: "SourceDBInstanceIdentifier",
  CreateDBCluster: "ReplicationSourceIdentifier",
  CopyDBClusterSnapshot: "SourceDBClusterSnapshotIdentifier",
  StartDBInstanceAutomatedBackupsReplication: "SourceDBInstanceArn",
};

// arn:aws:rds:us-east-1:123456789012:snapshot:name => us-east-1
const regionOf = when(
  isString,
  pipe(callProp("match", /^arn:[^:]+:[^:]+:([^:]+):\d+:./), get(1)),
);

const addSource = assign({
  source: ({ action, input }) => input[SOURCES[action]],
});

const isElsewhere = and(
  get("sourceRegion"),
  not(get("input.PreSignedUrl")),
  not(eq(get("sourceRegion"), get("region"))),
);

const toParameters = pipe(
  ({ action, version, input, region, source }) => ({
    Action: action,
    Version: version,
    KmsKeyId: input.KmsKeyId,
    DestinationRegion: region,
    [SOURCES[action]]: source,
  }),
  filter(Boolean),
);

// RDS sends this request to the other region, in the name of the caller.
const presignedUrl = pipe(
  all({
    host: ({ sourceRegion }) => `rds.${sourceRegion}.amazonaws.com`,
    parameters: toParameters,
    region: get("sourceRegion"),
    service: get("service"),
    credentials: get("credentials"),
    date: ({ clock }) => clock(),
  }),
  signQueryUrl,
);

const addPresignedUrl = assign({
  input: pipe(
    all({ input: get("input"), PreSignedUrl: presignedUrl }),
    ({ input, PreSignedUrl }) => ({ ...input, PreSignedUrl }),
  ),
});

const adapter = () => () =>
  pipe(
    addSource,
    assign({ sourceRegion: pipe(get("source"), regionOf) }),
    when(isElsewhere, addPresignedUrl),
  );

export const rds = client({ service: "rds", model, isGovFips: true, adapter });
