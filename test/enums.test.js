import { objectLambdaCommand } from "./compatibility.js";
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  all,
  append,
  filter,
  filterOut,
  forEach,
  get,
  eq,
  isEmpty,
  isIn,
  isPlainObject,
  keys,
  map,
  or,
  pick,
  pipe,
  prepend,
  tap,
  endsWith,
} from "riocuru";
import * as ownSns from "@grucloud/aws-client-sns/v3";
import * as sdkSns from "@aws-sdk/client-sns";
import * as ownDynamodb from "@grucloud/aws-client-dynamodb/v3";
import * as sdkDynamodb from "@aws-sdk/client-dynamodb";
import * as ownDocument from "@grucloud/aws-client-dynamodb/document";
import * as sdkDocument from "@aws-sdk/lib-dynamodb";

// The constants and the base classes of the v3 clients, compared with the ones of the AWS SDK

const isManagementApi = eq("apigatewaymanagementapi");

const SERVICES = [
  "accessanalyzer",
  "account",
  "acm-pca",
  "acm",
  "amp",
  "amplify",
  "api-gateway",
  "apigatewaymanagementapi",
  "apigatewayv2",
  "appconfig",
  "appflow",
  "appintegrations",
  "application-auto-scaling",
  "application-insights",
  "apprunner",
  "appstream",
  "appsync",
  "athena",
  "auditmanager",
  "auto-scaling-plans",
  "auto-scaling",
  "backup",
  "batch",
  "budgets",
  "cloudformation",
  "cloudfront",
  "cloudhsm-v2",
  "cloudsearch",
  "cloudtrail",
  "cloudwatch-events",
  "cloudwatch-logs",
  "cloudwatch",
  "codeartifact",
  "codebuild",
  "codecommit",
  "codedeploy",
  "codepipeline",
  "codestar-connections",
  "codestar-notifications",
  "cognito-identity-provider",
  "cognito-identity",
  "comprehend",
  "config-service",
  "controltower",
  "cost-explorer",
  "database-migration-service",
  "databrew",
  "datasync",
  "dax",
  "detective",
  "device-farm",
  "direct-connect",
  "directory-service",
  "docdb-elastic",
  "docdb",
  "dynamodb",
  "ec2",
  "ecr",
  "ecs",
  "efs",
  "eks",
  "elastic-beanstalk",
  "elastic-load-balancing-v2",
  "elasticache",
  "emr-containers",
  "emr-serverless",
  "emr",
  "eventbridge",
  "firehose",
  "fis",
  "fms",
  "fsx",
  "glacier",
  "global-accelerator",
  "glue",
  "grafana",
  "guardduty",
  "iam",
  "identitystore",
  "imagebuilder",
  "inspector2",
  "internetmonitor",
  "iot",
  "ivs",
  "ivschat",
  "kafka",
  "kendra",
  "keyspaces",
  "kinesis-analytics-v2",
  "kinesis-video",
  "kinesis",
  "kms",
  "lakeformation",
  "lambda",
  "lex-models-v2",
  "license-manager",
  "lightsail",
  "location",
  "macie2",
  "mediaconnect",
  "mediaconvert",
  "medialive",
  "mediapackage",
  "mediastore",
  "mediatailor",
  "memorydb",
  "mq",
  "mwaa",
  "neptune",
  "network-firewall",
  "networkmanager",
  "oam",
  "opensearch",
  "opensearchserverless",
  "organizations",
  "osis",
  "pipes",
  "quicksight",
  "ram",
  "rbin",
  "rds",
  "rds-data",
  "redshift-serverless",
  "redshift",
  "rekognition",
  "resiliencehub",
  "resource-explorer-2",
  "resource-groups",
  "rolesanywhere",
  "route-53-domains",
  "route-53",
  "route53-recovery-control-config",
  "route53-recovery-readiness",
  "route53resolver",
  "rum",
  "s3-control",
  "s3",
  "sagemaker",
  "scheduler",
  "schemas",
  "secrets-manager",
  "securityhub",
  "service-catalog",
  "service-quotas",
  "servicediscovery",
  "sesv2",
  "sfn",
  "shield",
  "signer",
  "sns",
  "sqs",
  "ssm-contacts",
  "ssm-incidents",
  "ssm",
  "sso-admin",
  "storage-gateway",
  "sts",
  "synthetics",
  "transfer",
  "vpc-lattice",
  "wafv2",
  "workspaces-web",
  "workspaces",
  "xray",
];

const load = pipe(
  all([
    prepend("@aws-sdk/client-"),
    pipe(prepend("@grucloud/aws-client-"), append("/v3")),
  ]),
  map((name) => import(name)),
);

// The entries of a CommonJS module, and the schemas: ListTopics$
const isSchema = or(
  endsWith("$"),
  isIn(["default", "errorTypeRegistries", "module.exports"]),
);

// The known gaps, which are in the README
const MISSING = {
  s3: [objectLambdaCommand],
  sts: [
    "decorateDefaultCredentialProvider",
    "getDefaultRoleAssumer",
    "getDefaultRoleAssumerWithWebIdentity",
  ],
};

const missingNames = ([sdk, own]) =>
  pipe(sdk, keys, filterOut(or(isSchema, isIn(keys(own)))));

test("the clients have the names of the AWS SDK, without the schemas", () =>
  pipe(
    SERVICES,
    forEach((service) =>
      pipe(service, load, missingNames, (names) =>
        assert.deepEqual(names, MISSING[service] ?? []),
      ),
    ),
  ));

const isConstant = (library) => (name) => isPlainObject(library[name]);

const constantNames = (sdk) =>
  pipe(sdk, keys, filterOut(isSchema), filter(isConstant(sdk)));

// As a text: the members are in the same order.
const constantsOf = (names) => pipe(pick(names), map(JSON.stringify));

const compareConstants =
  (service) =>
  ([sdk, own]) =>
    pipe(
      sdk,
      constantNames,
      tap((names) => assert.equal(isEmpty(names), isManagementApi(service))),
      constantsOf,
      (read) => assert.deepEqual(read(own), read(sdk)),
    );

test("the constants have the members of the ones of the AWS SDK", () =>
  pipe(
    SERVICES,
    forEach((service) => pipe(service, load, compareConstants(service))),
  ));

const isInstance = ([instance, Base]) => assert.ok(instance instanceof Base);

const areInstances = pipe(
  all([
    all([get("client"), get("library.__Client")]),
    all([get("command"), get("library.$Command")]),
  ]),
  forEach(isInstance),
);

const createSns = (library) => ({
  library,
  client: new library.SNSClient({ region: "us-east-1" }),
  command: new library.ListTopicsCommand({}),
});

const createDocument = ({ dynamodb, library }) => ({
  library,
  client: library.DynamoDBDocumentClient.from(
    new dynamodb.DynamoDBClient({ region: "us-east-1" }),
  ),
  command: new library.GetCommand({ TableName: "users", Key: { id: 1 } }),
});

test("the clients extend __Client, and the commands $Command", () =>
  pipe([ownSns, sdkSns], forEach(pipe(createSns, areInstances))));

test("the document client extends __Client, and its commands $Command", () =>
  pipe(
    [
      { dynamodb: ownDynamodb, library: ownDocument },
      { dynamodb: sdkDynamodb, library: sdkDocument },
    ],
    forEach(pipe(createDocument, areInstances)),
  ));
