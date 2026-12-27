import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import {
  all,
  callProp,
  get,
  identity,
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

const SERVICES = [
  "account",
  "dynamodb",
  "ec2",
  "ecs",
  "iam",
  "lambda",
  "s3",
  "sns",
  "sts",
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

// The shapes, the inputs, the outputs and the errors. The classes of the clients and of the commands
// have no middlewareStack.
const declaredTypes = namesIn(
  /^export (?:interface (?!\w+(?:ClientConfig|PaginationConfiguration)\s+extends\s+core)|type |declare class (?=\w+\s+extends\s+\w+ServiceException\s))(\w+)/gm,
);

const declaredValues = namesIn(/^export declare (?:class|const) (\w+)/gm);

const declarationsOf = (service) => readText(`types/${service}.d.ts`);

const expect = (expected) => (value) => assert.deepEqual(value, expected);

const withSdk = pipe(
  callProp(
    "replaceAll",
    /@grucloud\/aws-client-(\w+)\/v3/g,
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
  all({ declared: pipe(declarationsOf, declaredValues), exported: exportsOf }),
  map(callProp("toSorted")),
  ({ declared, exported }) => assert.deepEqual(declared, exported),
);

test("the declared values are the ones of the clients", () =>
  pipe(SERVICES, map(sameValues), (checks) => Promise.all(checks)));

// The other types are the same in both directions.
const DIFFERENCES = {
  // The body of an answer of S3 is always a Readable, and the one of Lambda has transformToString.
  sdkToOurs: [
    "s3.GetObjectAnnotationCommandOutput",
    "s3.GetObjectAnnotationOutput",
    "s3.GetObjectCommandOutput",
    "s3.GetObjectOutput",
    "s3.GetObjectTorrentCommandOutput",
    "s3.GetObjectTorrentOutput",
    "s3.GetPartCommandOutput",
    "s3.GetPartOutput",
    "lambda.InvocationResponse",
  ],
  // The inputs accept more bodies, and the errors have no $retryable.
  oursToSdk: [
    "sts.IDPCommunicationErrorException",
    "account.InternalServerException",
    "lambda.InvocationRequest",
    "lambda.InvokeAsyncCommandInput",
    "lambda.InvokeAsyncRequest",
    "lambda.InvokeWithResponseStreamRequest",
    "s3.PutObjectAnnotationCommandInput",
    "s3.PutObjectAnnotationRequest",
    "s3.PutObjectCommandInput",
    "s3.PutObjectRequest",
    "dynamodb.ReplicatedWriteConflictException",
    "lambda.SendDurableExecutionCallbackSuccessRequest",
    "account.TooManyRequestsException",
    "s3.UploadPartCommandInput",
    "s3.UploadPartRequest",
  ],
};

const expectError = (names) =>
  switchCase(isIn(names), "// @ts-expect-error\n", "");

const idOf = ({ service, name }) => `${service}.${name}`;

// Both lines are refused when a type cannot replace the other one.
const comparisonOf = pipe(
  all({
    name: get("name"),
    sdkToOurs: pipe(idOf, expectError(DIFFERENCES.sdkToOurs)),
    oursToSdk: pipe(idOf, expectError(DIFFERENCES.oursToSdk)),
  }),
  ({ name, sdkToOurs, oursToSdk }) => `
${sdkToOurs}export type SdkToOurs_${name} = Assign<Ours.${name}, Sdk.${name}>;
${oursToSdk}export type OursToSdk_${name} = Assign<Sdk.${name}, Ours.${name}>;`,
);

const comparisonsOf = (service) =>
  pipe(
    service,
    declarationsOf,
    declaredTypes,
    tap((names) => assert.ok(names.length > 50)),
    map((name) => comparisonOf({ service, name })),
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
  all({ service: identity, comparisons: comparisonsOf }),
  ({ service, comparisons }) => ({
    file: `${service}.ts`,
    source: `
import type * as Ours from "@grucloud/aws-client-${service}/v3";
import type * as Sdk from "@aws-sdk/client-${service}";
type Assign<To, From extends To> = From;
${comparisons}`,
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
