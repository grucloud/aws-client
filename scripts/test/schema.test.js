import { test } from "node:test";
import assert from "node:assert/strict";
import {
  callProp,
  pipe,
  get,
  tap,
  size,
  unless,
  includes,
  prepend,
} from "riocuru";
import { select } from "../schema.js";
import { build, compile } from "../compile.js";
import { fetchModel, downloadModels, noticeChanges } from "../download.js";

const expect = (expected) => (value) => assert.deepEqual(value, expected);

test("select a single service case-insensitively", () =>
  pipe(["SNS"], select, expect([{ service: "sns", path: undefined }])));

test("--all selects each supported client once", () =>
  pipe(
    ["--all"],
    select,
    expect([
      { service: "accessanalyzer" },
      { service: "account" },
      { service: "acm" },
      { service: "acm-pca" },
      { service: "amp" },
      { service: "amplify" },
      { service: "api-gateway" },
      { service: "apigatewaymanagementapi" },
      { service: "apigatewayv2" },
      { service: "appconfig" },
      { service: "appflow" },
      { service: "appintegrations" },
      { service: "application-auto-scaling" },
      { service: "application-insights" },
      { service: "apprunner" },
      { service: "appstream" },
      { service: "appsync" },
      { service: "athena" },
      { service: "auditmanager" },
      { service: "auto-scaling" },
      { service: "auto-scaling-plans" },
      { service: "backup" },
      { service: "batch" },
      { service: "budgets" },
      { service: "cloudformation" },
      { service: "cloudfront" },
      { service: "cloudhsm-v2" },
      { service: "cloudsearch" },
      { service: "cloudtrail" },
      { service: "cloudwatch" },
      { service: "cloudwatch-events" },
      { service: "cloudwatch-logs" },
      { service: "codeartifact" },
      { service: "codebuild" },
      { service: "codecommit" },
      { service: "codedeploy" },
      { service: "codepipeline" },
      { service: "codestar-connections" },
      { service: "codestar-notifications" },
      { service: "cognito-identity" },
      { service: "cognito-identity-provider" },
      { service: "comprehend" },
      { service: "config-service" },
      { service: "controltower" },
      { service: "cost-explorer" },
      { service: "database-migration-service" },
      { service: "databrew" },
      { service: "datasync" },
      { service: "dax" },
      { service: "detective" },
      { service: "device-farm" },
      { service: "direct-connect" },
      { service: "directory-service" },
      { service: "docdb" },
      { service: "docdb-elastic" },
      { service: "dynamodb" },
      { service: "ec2" },
      { service: "ecr" },
      { service: "ecs" },
      { service: "efs" },
      { service: "eks" },
      { service: "elastic-beanstalk" },
      { service: "elastic-load-balancing-v2" },
      { service: "elasticache" },
      { service: "emr" },
      { service: "emr-containers" },
      { service: "emr-serverless" },
      { service: "eventbridge" },
      { service: "firehose" },
      { service: "fis" },
      { service: "fms" },
      { service: "fsx" },
      { service: "glacier" },
      { service: "global-accelerator" },
      { service: "glue" },
      { service: "grafana" },
      { service: "guardduty" },
      { service: "iam" },
      { service: "identitystore" },
      { service: "imagebuilder" },
      { service: "inspector2" },
      { service: "internetmonitor" },
      { service: "iot" },
      { service: "ivs" },
      { service: "ivschat" },
      { service: "kafka" },
      { service: "kendra" },
      { service: "keyspaces" },
      { service: "kinesis" },
      { service: "kinesis-analytics-v2" },
      { service: "kinesis-video" },
      { service: "kms" },
      { service: "lakeformation" },
      { service: "lambda" },
      { service: "lex-models-v2" },
      { service: "license-manager" },
      { service: "lightsail" },
      { service: "location" },
      { service: "macie2" },
      { service: "mediaconnect" },
      { service: "mediaconvert" },
      { service: "medialive" },
      { service: "mediapackage" },
      { service: "mediastore" },
      { service: "mediatailor" },
      { service: "memorydb" },
      { service: "mq" },
      { service: "mwaa" },
      { service: "neptune" },
      { service: "network-firewall" },
      { service: "networkmanager" },
      { service: "oam" },
      { service: "opensearch" },
      { service: "opensearchserverless" },
      { service: "organizations" },
      { service: "osis" },
      { service: "pipes" },
      { service: "quicksight" },
      { service: "ram" },
      { service: "rbin" },
      { service: "rds" },
      { service: "rds-data" },
      { service: "redshift" },
      { service: "redshift-serverless" },
      { service: "rekognition" },
      { service: "resiliencehub" },
      { service: "resource-explorer-2" },
      { service: "resource-groups" },
      { service: "rolesanywhere" },
      { service: "route-53" },
      { service: "route-53-domains" },
      { service: "route53-recovery-control-config" },
      { service: "route53-recovery-readiness" },
      { service: "route53resolver" },
      { service: "rum" },
      { service: "s3" },
      { service: "s3-control" },
      { service: "sagemaker" },
      { service: "scheduler" },
      { service: "schemas" },
      { service: "secrets-manager" },
      { service: "securityhub" },
      { service: "service-catalog" },
      { service: "service-quotas" },
      { service: "servicediscovery" },
      { service: "sesv2" },
      { service: "sfn" },
      { service: "shield" },
      { service: "signer" },
      { service: "sns" },
      { service: "sqs" },
      { service: "ssm" },
      { service: "ssm-contacts" },
      { service: "ssm-incidents" },
      { service: "sso-admin" },
      { service: "storage-gateway" },
      { service: "sts" },
      { service: "synthetics" },
      { service: "transfer" },
      { service: "vpc-lattice" },
      { service: "wafv2" },
      { service: "workspaces" },
      { service: "workspaces-web" },
      { service: "xray" },
    ]),
  ));

test("local files preserve case and default to SNS", () =>
  pipe(
    ["Model.json"],
    select,
    expect([{ service: "sns", path: "Model.json" }]),
  ));

test("explicit local file", () =>
  pipe(
    ["iam", "IAM.json"],
    select,
    expect([{ service: "iam", path: "IAM.json" }]),
  ));

test("unknown service", () => assert.rejects(select(["unknown"]), /Usage/));

test("no arguments selects every client", () =>
  pipe([], select, size, expect(164)));

test("--all cannot use a single input file", () =>
  assert.rejects(select(["--all", "model.json"]), /Usage/));

const stub = (reply) =>
  tap(({ mock }) => mock.method(globalThis, "fetch", reply));

const model = {
  shapes: {
    "com.amazonaws.sns#SNS": { type: "service", version: "2010-03-31" },
  },
};

test(
  "download the selected model without compiling",
  pipe(
    stub(
      pipe(
        expect(
          "https://raw.githubusercontent.com/aws/api-models-aws/main/models/sns/service/2010-03-31/sns-2010-03-31.json",
        ),
        () => Response.json(model),
      ),
    ),
    () => ({ service: "sns" }),
    fetchModel,
    get("raw"),
    JSON.parse,
    expect(model),
  ),
);

test("reject non-success HTTP responses", (context) =>
  assert.rejects(
    pipe(
      context,
      stub(() => new Response(null, { status: 503 })),
      () => ({ service: "iam" }),
      fetchModel,
    ),
    /iam.*HTTP 503/,
  ));

test("reject a different service model", (context) =>
  assert.rejects(
    pipe(
      context,
      stub(() => Response.json(model)),
      () => ({ service: "sts" }),
      fetchModel,
    ),
    /does not match/,
  ));

test("download rejects local input", () =>
  assert.rejects(downloadModels(["sns", "file.json"]), /Usage/));

test("missing input suggests the download command", () =>
  assert.rejects(
    build({ service: "sns", path: "missing-model.json" }),
    /npm run download -- sns/,
  ));

test(
  "compile reads a local model without fetching",
  pipe(
    stub(() => assert.fail("unexpected network request")),
    () => ({ service: "sns", path: new URL("./model.json", import.meta.url) }),
    build,
    get("data"),
    expect({ version: "2010-03-31", operations: {} }),
  ),
);

const operation = {
  type: "operation",
  input: { target: "smithy.api#Unit" },
  output: { target: "smithy.api#Unit" },
};

const mixed = {
  shapes: {
    ...model.shapes,
    "com.amazonaws.sns#Signed": operation,
    "com.amazonaws.sns#Open": {
      ...operation,
      traits: { "smithy.api#auth": [] },
    },
  },
};

test("compile lists the operations sent without a signature", () =>
  pipe(
    mixed,
    compile("sns"),
    expect({
      version: "2010-03-31",
      unsigned: ["Open"],
      operations: { Signed: [{}, {}], Open: [{}, {}] },
    }),
  ));

const restJson = {
  shapes: {
    "com.amazonaws.account#Account": {
      type: "service",
      version: "2021-02-01",
      traits: { "aws.protocols#restJson1": {} },
    },
    "com.amazonaws.account#Get": {
      ...operation,
      input: { target: "com.amazonaws.account#Input" },
      traits: { "smithy.api#http": { method: "POST", uri: "/get" } },
    },
    "com.amazonaws.account#Input": {
      type: "structure",
      members: {
        Token: { target: "smithy.api#String" },
        Date: { target: "smithy.api#Timestamp" },
        IsoDate: { target: "com.amazonaws.account#IsoDate" },
      },
    },
    "com.amazonaws.account#IsoDate": {
      type: "timestamp",
      traits: { "smithy.api#timestampFormat": "date-time" },
    },
  },
};

test("compile adds the path and the formats of dates of REST-JSON", () =>
  pipe(
    restJson,
    compile("account"),
    expect({
      version: "2021-02-01",
      operations: { Get: [{ Token: 0, Date: 3, IsoDate: 5 }, {}, "/get"] },
    }),
  ));

const awsJsonWithName = {
  shapes: {
    "com.amazonaws.glue#Glue": {
      type: "service",
      version: "2017-03-31",
      traits: { "aws.protocols#awsJson1_1": {} },
    },
    "com.amazonaws.glue#Get": {
      ...operation,
      output: { target: "com.amazonaws.glue#Output" },
    },
    "com.amazonaws.glue#Output": {
      type: "structure",
      members: {
        SparkConnect: {
          target: "smithy.api#String",
          traits: { "smithy.api#jsonName": "SPARK_CONNECT" },
        },
      },
    },
  },
};

test("compile ignores jsonName for AWS JSON", () =>
  pipe(
    awsJsonWithName,
    compile("glue"),
    expect({
      version: "2017-03-31",
      protocol: "awsJson1_1",
      target: "Glue",
      operations: { Get: [{}, { SparkConnect: 0 }] },
    }),
  ));

const awsJsonWithMemberTimestamp = {
  shapes: {
    "com.amazonaws.redshiftserverless#RedshiftServerless": {
      type: "service",
      version: "2021-04-21",
      traits: { "aws.protocols#awsJson1_1": {} },
    },
    "com.amazonaws.redshiftserverless#Get": {
      ...operation,
      output: { target: "com.amazonaws.redshiftserverless#Output" },
    },
    "com.amazonaws.redshiftserverless#Output": {
      type: "structure",
      members: {
        CreatedAt: {
          target: "smithy.api#Timestamp",
          traits: { "smithy.api#timestampFormat": "date-time" },
        },
        UpdatedAt: { target: "smithy.api#Timestamp" },
      },
    },
  },
};

test("compile reads member timestampFormat date-time for AWS JSON", () =>
  pipe(
    awsJsonWithMemberTimestamp,
    compile("redshift-serverless"),
    expect({
      version: "2021-04-21",
      protocol: "awsJson1_1",
      target: "RedshiftServerless",
      operations: { Get: [{}, { CreatedAt: 5, UpdatedAt: 3 }] },
    }),
  ));

const string = "smithy.api#String";
const names = "com.amazonaws.s3#Names";

const restXml = {
  shapes: {
    "com.amazonaws.s3#AmazonS3": {
      type: "service",
      version: "2006-03-01",
      traits: {
        "aws.protocols#restXml": {},
        "smithy.api#xmlNamespace": { uri: "http://s3/" },
      },
    },
    "com.amazonaws.s3#Put": {
      type: "operation",
      input: { target: "com.amazonaws.s3#PutInput" },
      output: { target: "com.amazonaws.s3#PutOutput" },
      traits: {
        "smithy.api#http": { method: "PUT", uri: "/{Bucket}?acl" },
        "aws.protocols#httpChecksum": { requestChecksumRequired: true },
      },
    },
    "com.amazonaws.s3#Events": {
      type: "operation",
      input: { target: "com.amazonaws.s3#EventsRequest" },
      output: { target: "com.amazonaws.s3#EventsOutput" },
      traits: { "smithy.api#http": { method: "POST", uri: "/" } },
    },
    "com.amazonaws.s3#EventsRequest": {
      type: "structure",
      members: { Id: { target: string } },
    },
    "com.amazonaws.s3#PutInput": {
      type: "structure",
      members: {
        Bucket: { target: string, traits: { "smithy.api#httpLabel": {} } },
        Id: { target: string, traits: { "smithy.api#httpQuery": "id" } },
        Expires: {
          target: string,
          traits: { "smithy.api#httpHeader": "Expires" },
        },
        Since: {
          target: "smithy.api#Timestamp",
          traits: {
            "smithy.api#httpHeader": "x-since",
          },
        },
        Names: {
          target: names,
          traits: { "smithy.api#httpHeader": "x-names" },
        },
        Metadata: {
          target: "com.amazonaws.s3#Metadata",
          traits: {
            "smithy.api#httpPrefixHeaders": "x-meta-",
          },
        },
        Policy: {
          target: "com.amazonaws.s3#Policy",
          traits: {
            "smithy.api#httpPayload": {},
            "smithy.api#xmlName": "AccessPolicy",
          },
        },
      },
    },
    "com.amazonaws.s3#Policy": {
      type: "structure",
      members: {
        Type: {
          target: string,
          traits: {
            "smithy.api#xmlName": "xsi:type",
            "smithy.api#xmlAttribute": {},
          },
        },
        Names: { target: names },
        Rules: {
          target: names,
          traits: {
            "smithy.api#xmlName": "Rule",
            "smithy.api#xmlFlattened": {},
          },
        },
      },
    },
    "com.amazonaws.s3#Names": {
      type: "list",
      member: { target: string, traits: { "smithy.api#xmlName": "Name" } },
    },
    "com.amazonaws.s3#PutOutput": {
      type: "structure",
      members: { Date: { target: "smithy.api#Timestamp" } },
    },
    "com.amazonaws.s3#EventsOutput": {
      type: "structure",
      members: {
        Stream: {
          target: "com.amazonaws.s3#Stream",
          traits: { "smithy.api#httpPayload": {} },
        },
      },
    },
    "com.amazonaws.s3#Stream": {
      type: "union",
      members: {
        Bytes: { target: "com.amazonaws.s3#Bytes" },
        End: { target: "com.amazonaws.s3#End" },
      },
      traits: { "smithy.api#streaming": {} },
    },
    "com.amazonaws.s3#Bytes": {
      type: "structure",
      members: {
        Value: {
          target: "smithy.api#Blob",
          traits: { "smithy.api#eventPayload": {} },
        },
      },
    },
    "com.amazonaws.s3#End": {
      type: "structure",
      members: { Id: { target: string } },
    },
  },
};

const withEventHeader = pipe(
  () => structuredClone(restXml),
  tap(({ shapes }) => {
    shapes["com.amazonaws.s3#End"].members.Id.traits = {
      "smithy.api#eventHeader": {},
    };
  }),
);

const compileEventHeader = pipe(withEventHeader, compile("s3"));

test("compile refuses an event with a field in a header", () =>
  assert.rejects(Promise.try(compileEventHeader), {
    message: "Unsupported headers in an event",
  }));

test("compile tells where REST-XML puts each field", () =>
  pipe(
    restXml,
    compile("s3"),
    expect({
      version: "2006-03-01",
      xmlNamespace: "http://s3/",
      operations: {
        Put: {
          http: ["PUT", "/{Bucket}", "acl"],
          input: {
            query: { "Id:id": 0 },
            headers: { Expires: 6, "Since:x-since": 6, "Names:x-names": [0] },
            prefix: ["Metadata", "x-meta-"],
            payload: [
              "Policy",
              {
                "Type:@xsi:type": 0,
                Names: [0, "Name"],
                "Rules:Rule": [0, ""],
              },
              "AccessPolicy",
            ],
          },
          output: { body: { Date: 5 } },
          checksum: true,
        },
        Events: {
          http: ["POST", "/"],
          input: { body: { Id: 0 }, root: "EventsRequest" },
          output: {
            events: ["Stream", { Bytes: ["Value", 4], End: { Id: 0 } }],
          },
        },
      },
    }),
  ));

const models = [
  { service: "sns", url: "https://example.org/sns.json", raw: "abc" },
  { service: "ec2", url: "https://example.org/ec2.json", raw: "abc" },
];
const digest =
  "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";
const noticeText = (snsHash) =>
  `https://example.org/sns.json\nSource SHA-256: ${snsHash}\nhttps://example.org/ec2.json\nSource SHA-256: ${digest}\n`;

test("download reports only services with changed hashes", () =>
  pipe(
    "0",
    callProp("repeat", 64),
    noticeText,
    noticeChanges(models),
    expect({ contents: noticeText(digest), services: ["sns"] }),
  ));

test("repeat download reports no changes", () =>
  pipe(
    digest,
    noticeText,
    noticeChanges(models),
    expect({ contents: noticeText(digest), services: [] }),
  ));
