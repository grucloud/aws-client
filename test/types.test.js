import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import {
  all,
  append,
  callProp,
  eq,
  get,
  identity,
  isEmpty,
  isIn,
  keys,
  map,
  pipe,
  pluck,
  switchCase,
  tap,
  uniq,
} from "riocuru";

// The declarations are compared with the ones of the AWS SDK by the compiler of TypeScript.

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

const root = new URL("../", import.meta.url);

const inRoot = (path) => new URL(path, root);

const readText = (path) => readFile(inRoot(path), "utf8");

// Not in git, and it finds the packages
const workspace = "node_modules/.cache/aws-client-types/";

const tsc = fileURLToPath(inRoot("node_modules/typescript/bin/tsc"));

const OPTIONS = [
  "--noEmit",
  "--strict",
  "--pretty",
  "false",
  "--module",
  "nodenext",
  "--target",
  "esnext",
];

const readAll = pipe(Array.fromAsync, callProp("join", ""));

const runCompiler = (files) =>
  spawn(process.execPath, [tsc, ...OPTIONS, ...files], {
    cwd: fileURLToPath(root),
    stdio: ["ignore", "pipe", "inherit"],
  });

// The files => what the compiler prints
const check = pipe(runCompiler, get("stdout"), readAll);

const save = ({ file, source }) =>
  pipe(
    mkdir(inRoot(workspace), { recursive: true }),
    () => writeFile(inRoot(workspace + file), source),
    () => workspace + file,
  );

const namesIn = (pattern) =>
  pipe(callProp("matchAll", pattern), Array.from, pluck(1), uniq);

// The shapes, the inputs, the outputs and the errors. Client and command classes
// have different middleware support.
const declaredTypes = namesIn(
  /^export (?:interface (?!\w+(?:ClientConfig|PaginationConfiguration)\s+extends\s+core)|type |declare class (?=\w+\s+extends\s+\w+ServiceException\s)|declare enum )(\w+)/gm,
);

const declaredValues = namesIn(/^export declare (?:class|const|enum) (\w+)/gm);

const constants = namesIn(/^export declare const (\w+): \{/gm);

// The classes that all the clients and all the commands extend
const BASES = ["$Command", "__Client"];

const declarationsOf = (service) => readText(`types/${service}.d.ts`);

const expect = (expected) => (value) => assert.deepEqual(value, expected);

const withSdk = pipe(
  callProp(
    "replaceAll",
    /@grucloud\/aws-client-([\w-]+)\/v3/g,
    "@aws-sdk/client-$1",
  ),
  callProp(
    "replaceAll",
    "@grucloud/aws-client-dynamodb/document",
    "@aws-sdk/lib-dynamodb",
  ),
  callProp(
    "replaceAll",
    "@grucloud/aws-client-dynamodb/util",
    "@aws-sdk/util-dynamodb",
  ),
);

const SAMPLE = "test/types/sample.ts";

// Alone, as the declarations of the AWS SDK would load the ones of Node.js.
test("a program compiles with the types", () =>
  pipe([SAMPLE], check, expect("")));

test("the same program compiles with the AWS SDK", () =>
  pipe(
    SAMPLE,
    readText,
    all({ file: () => "sample.ts", source: withSdk }),
    save,
    (copy) => [copy, "--types", "node"],
    check,
    expect(""),
  ));

const exportsOf = pipe(
  (service) => import(`../clients/${service}/v3.js`),
  keys,
);

const sameValues = pipe(
  all({
    declared: pipe(declarationsOf, declaredValues, append(BASES)),
    exported: exportsOf,
  }),
  map(callProp("toSorted")),
  ({ declared, exported }) => assert.deepEqual(declared, exported),
);

test("the declared values are the ones of the clients", () =>
  pipe(SERVICES, map(sameValues), (checks) => Promise.all(checks)));

// The other types are the same in both directions.
// Streaming responses in Node.js always use Readable.
const NARROWER = [
  "athena.GetQueryResultStreamCommandOutput",
  "codeartifact.GetPackageVersionAssetCommandOutput",
  "glacier.GetJobOutputCommandOutput",
  "lakeformation.GetWorkUnitResultsCommandOutput",
  "medialive.DescribeInputDeviceThumbnailCommandOutput",
  "s3.GetObjectAnnotationCommandOutput",
  "s3.GetObjectCommandOutput",
  "s3.GetObjectTorrentCommandOutput",
  "s3.GetPartCommandOutput",
];

const expectError = switchCase(isIn(NARROWER), "// @ts-expect-error\n", "");

const idOf = ({ service, name }) => `${service}.${name}`;

// A line is refused when a type cannot replace the other one.
const comparisonOf = pipe(
  all({
    name: get("name"),
    refused: pipe(idOf, expectError),
  }),
  ({ name, refused }) => `
${refused}export type SdkToOurs_${name} = Assign<Ours.${name}, Sdk.${name}>;
export type OursToSdk_${name} = Assign<Sdk.${name}, Ours.${name}>;`,
);

const comparisonsOf = (service) =>
  pipe(
    service,
    declarationsOf,
    declaredTypes,
    tap(
      switchCase(
        () => isManagementApi(service),
        (names) => assert.equal(names.length, 15),
        (names) => assert.ok(names.length > 50),
      ),
    ),
    map((name) => comparisonOf({ service, name })),
    callProp("join", ""),
  );

// The values of an enumeration: BucketCannedACL.private
const constantComparisonsOf = (service) =>
  pipe(
    service,
    declarationsOf,
    constants,
    tap(pipe(isEmpty, expect(isManagementApi(service)))),
    map(
      (name) => `
export type SdkToOurs_values_${name} = Assign<typeof Ours.${name}, typeof Sdk.${name}>;
export type OursToSdk_values_${name} = Assign<typeof Sdk.${name}, typeof Ours.${name}>;`,
    ),
    callProp("join", ""),
  );

// The names of the types of @aws-sdk/lib-dynamodb and of @aws-sdk/util-dynamodb
const DOCUMENT = {
  document: { file: "dynamodb-document", sdk: "@aws-sdk/lib-dynamodb" },
  util: { file: "dynamodb-util", sdk: "@aws-sdk/util-dynamodb" },
};

const documentNames = namesIn(
  /^export (?:interface|type) (?!\w+Configuration)(\w+)/gm,
);

const saveDocumentComparisons = ([entry, { file, sdk }]) =>
  pipe(
    file,
    declarationsOf,
    documentNames,
    tap((names) => assert.ok(names.length > 5)),
    map((name) => comparisonOf({ service: entry, name })),
    callProp("join", ""),
    (comparisons) => ({
      file: file + ".ts",
      source: `
import type * as Ours from "@grucloud/aws-client-dynamodb/${entry}";
import type * as Sdk from "${sdk}";
type Assign<To, From extends To> = From;
${comparisons}`,
    }),
    save,
  );

test("the types of the document client can replace the ones of the AWS SDK", () =>
  pipe(
    DOCUMENT,
    Object.entries,
    map(saveDocumentComparisons),
    (files) => Promise.all(files),
    check,
    expect(""),
  ));

const saveComparisons = pipe(
  all({
    service: identity,
    comparisons: comparisonsOf,
    constants: constantComparisonsOf,
  }),
  ({ service, comparisons, constants }) => ({
    file: `${service}.ts`,
    source: `
import type * as Ours from "@grucloud/aws-client-${service}/v3";
import type * as Sdk from "@aws-sdk/client-${service}";
type Assign<To, From extends To> = From;
${comparisons}${constants}`,
  }),
  save,
);

test("each type can replace the one of the AWS SDK", () =>
  pipe(
    SERVICES,
    map(saveComparisons),
    (files) => Promise.all(files),
    check,
    expect(""),
  ));
