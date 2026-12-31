import { execFile } from "node:child_process";
import {
  mkdtemp,
  readFile,
  readdir,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { basename, join, resolve } from "node:path";
import { promisify, styleText } from "node:util";
import { build } from "esbuild";
import { run } from "../scripts/schema.js";
export { version as esbuildVersion } from "esbuild";
import {
  all,
  and,
  append,
  applyTo,
  assign,
  callProp,
  join as joinWith,
  eq,
  filter,
  first,
  get,
  gt,
  isEmpty,
  isFunction,
  keys,
  lt,
  map,
  not,
  omit,
  pipe,
  reduce,
  reject,
  set,
  switchCase,
  tap,
  tryCatch,
  unless,
  values,
  endsWith,
  trim,
} from "riocuru";

const require = createRequire(import.meta.url);

const root = resolve(import.meta.dirname, "..");

// The name of each service, and the operations which its bundle keeps.
// As in the AWS SDK, the client of S3 needs CreateSession for the directory buckets.
const SERVICES = {
  ec2: { label: "EC2", expected: "DescribeInstances" },
  s3: { label: "S3", expected: "CreateSession, ListObjectsV2" },
  rds: { label: "RDS", expected: "DescribeDBInstances" },
  lambda: { label: "Lambda", expected: "ListFunctions" },
  dynamodb: { label: "DynamoDB", expected: "ListTables" },
  iam: { label: "IAM", expected: "ListRoles" },
  sqs: { label: "SQS", expected: "ListQueues" },
  sns: { label: "SNS", expected: "ListTopics" },
  ecs: { label: "ECS", expected: "ListClusters" },
  "cloudwatch-logs": {
    label: "CloudWatch Logs",
    expected: "DescribeLogGroups",
  },
};

const readText = (path) => readFile(path, "utf8");

const readJson = pipe(readText, JSON.parse);

const npm = ({ args, cwd }) => promisify(execFile)("npm", args, { cwd });

const within = (directory) => (name) => join(directory, name);

const createDirectory = pipe(within(tmpdir()), mkdtemp);

const removeDirectory = (directory) =>
  rm(directory, { recursive: true, force: true });

// Runs with a temporary directory, which is removed after
const withDirectory = ({ name, run }) =>
  pipe(name, createDirectory, tryCatch(run, reject, removeDirectory));

// A directory of this repository => the path of the archive of its package
const pack = (archives) =>
  pipe(
    (directory) => ({
      args: [
        "pack",
        "--silent",
        "--ignore-scripts",
        "--pack-destination",
        archives,
      ],
      cwd: join(root, directory),
    }),
    npm,
    get("stdout"),
    trim,
    within(archives),
  );

const diskBytes = pipe(
  (directory) => readdir(directory, { recursive: true, withFileTypes: true }),
  filter(callProp("isFile")),
  map.pool(
    64,
    pipe(({ parentPath, name }) => join(parentPath, name), stat, get("size")),
  ),
  reduce((total, bytes) => total + bytes, 0),
);

const createPackage = ({ directory }) =>
  writeFile(join(directory, "package.json"), '{"private":true}');

const install = pipe(
  tap(createPackage),
  ({ directory, packages }) => ({
    args: [
      "install",
      "--ignore-scripts",
      "--no-audit",
      "--no-fund",
      "--prefer-offline",
      "--no-save",
      ...packages,
    ],
    cwd: directory,
  }),
  npm,
);

const joinNames = joinWith(", ");

const operationNames = pipe(
  get("service"),
  (service) => `${root}/clients/${service}/operations.js`,
  require,
  omit(["model"]),
  keys,
);

const isRetained = (code) => (name) => code.includes(`action:"${name}"`);

const checkRetained = tap.if(
  and(get("treeShaking"), not(eq(get("found"), get("expected")))),
  ({ found }) => reject(new Error(`Unexpected retained operations: ${found}`)),
);

const schemaBytes = ({ inputs, service }) =>
  pipe(
    inputs,
    get([
      `node_modules/@grucloud/aws-client-${service}/operations.js`,
      "bytesInOutput",
    ]),
  );

const describeOperations = pipe(
  assign({ names: operationNames, bytes: schemaBytes }),
  assign({
    retained: ({ names, contents }) =>
      names.filter(isRetained(Buffer.from(contents).toString())),
  }),
  assign({
    found: pipe(get("retained"), callProp("toSorted"), joinNames),
    expected: ({ service }) => pipe(SERVICES, get([service, "expected"])),
  }),
  checkRetained,
  ({ found, retained, names, bytes }) =>
    `${found} (${retained.length}/${names.length} operations, ${(bytes / 1000).toFixed(1)} kB)`,
);

const isCommand = (service) =>
  and(
    pipe(first, callProp("includes", `/client-${service}/dist-es/commands/`)),
    pipe(first, endsWith("Command.js")),
    pipe(get("1.bytesInOutput"), lt(0)),
  );

const describeCommands = ({ inputs, service }) =>
  pipe(
    inputs,
    Object.entries,
    filter(isCommand(service)),
    map(([path]) => basename(path, "Command.js")),
    joinNames,
  );

const isAws = eq(get("provider"), "aws");

const bundle = ({ directory, source, treeShaking }) =>
  build({
    absWorkingDir: directory,
    stdin: { contents: source, resolveDir: directory },
    bundle: true,
    platform: "node",
    target: "node26",
    format: "cjs",
    mainFields: ["module", "main"],
    treeShaking,
    minify: true,
    write: false,
    metafile: true,
  });

// Loads the bundle, which must give the function of the example
const checkExample = pipe(
  assign({
    filename: ({ directory, provider, treeShaking }) =>
      join(directory, `${provider}-${treeShaking}.cjs`),
  }),
  tap(({ filename, contents }) => writeFile(filename, contents)),
  get("filename"),
  require,
  values,
  first,
  unless(isFunction, () => reject(new Error("Missing example export"))),
);

const measureBundle = pipe(
  assign({ result: bundle }),
  assign({
    contents: get("result.outputFiles.0.contents"),
    inputs: pipe(get("result.metafile.outputs"), values, first, get("inputs")),
  }),
  tap(checkExample),
  all({
    bytes: get("contents.length"),
    retained: switchCase(isAws, describeCommands, describeOperations),
  }),
);

const reduction = ({ on, off }) =>
  `${((1 - on.bytes / off.bytes) * 100).toFixed(1)}%`;

const packageOf = switchCase(
  isAws,
  ({ service }) => `@aws-sdk/client-${service}`,
  ({ service }) => `@grucloud/aws-client-${service}`,
);

// { service, provider, directory } => a row of the table
const measure = pipe(
  assign({
    modules: ({ directory }) => join(directory, "node_modules"),
    name: packageOf,
    source: pipe(
      ({ service, provider }) =>
        join(import.meta.dirname, service, `${provider}.js`),
      readText,
    ),
  }),
  assign({
    version: pipe(
      ({ modules, name }) => join(modules, name, "package.json"),
      readJson,
      get("version"),
    ),
    disk: pipe(get("modules"), diskBytes),
    off: pipe(set("treeShaking", false), measureBundle),
  }),
  // After the other one: the directory is removed when a bundle fails.
  assign({
    on: pipe(set("treeShaking", true), measureBundle),
  }),
  all({
    service: get("service"),
    label: ({ service }) => pipe(SERVICES, get([service, "label"])),
    provider: get("provider"),
    version: get("version"),
    disk: get("disk"),
    off: get("off.bytes"),
    on: get("on.bytes"),
    shaken: reduction,
    retained: get("on.retained"),
  }),
);

const installAndMeasure = (context) =>
  withDirectory({
    name: "aws-client-size-",
    run: (directory) =>
      pipe(context, set("directory", directory), tap(install), measure),
  });

// The packages of this repository which a client needs may not be published yet.
const localDirectories = (service) =>
  pipe(
    join(root, "clients", service, "package.json"),
    readJson,
    get(["dependencies", "@grucloud/node-http-handler"]),
    switchCase(isEmpty, [], ["node-http-handler"]),
    (handler) => ["aws-client-core", ...handler, `clients/${service}`],
  );

const measureLocal = (service) =>
  withDirectory({
    name: "aws-client-archives-",
    run: (archives) =>
      pipe(
        service,
        localDirectories,
        map(pack(archives)),
        (packages) => ({ service, provider: "grucloud", packages }),
        installAndMeasure,
      ),
  });

const sdkVersion = (name) =>
  pipe(join(root, "package.json"), readJson, get(["devDependencies", name]));

const measureSdk = pipe(
  (service) => ({ service, provider: "aws" }),
  assign({ name: packageOf }),
  assign({ version: pipe(get("name"), sdkVersion) }),
  ({ name, version, ...context }) => ({
    ...context,
    packages: [`${name}@${version}`],
  }),
  installAndMeasure,
);

const measureBoth = (service) =>
  pipe([measureLocal, measureSdk], map.series(applyTo(service)));

const emphasize = switchCase(
  () => process.stdout.isTTY,
  (label) => styleText("bold", label),
  (label) => `**${label}**`,
);

// 17.97 => 18x, 5.68 => 5.7x
const times = pipe(
  switchCase(lt(9.95), Math.round, callProp("toFixed", 1)),
  append("x"),
);

export const comparison = (highlight) => (field) =>
  pipe(
    ([local, aws]) => aws[field] / local[field],
    switchCase(
      and(lt(0.95), gt(1.05)),
      "about equal",
      lt(1),
      pipe(times, append(" smaller"), highlight),
      (ratio) => `${times(1 / ratio)} larger`,
    ),
  );

const describeSavings = pipe(
  all({
    label: get("0.label"),
    disk: comparison(emphasize)("disk"),
    on: comparison(emphasize)("on"),
  }),
  ({ label, disk, on }) => `${label}  Installed ${disk}  Bundle ${on}`,
);

const report = (results) =>
  pipe(
    [
      "GruCloud compared with AWS SDK v3",
      ...results.map(describeSavings),
      "Sizes in bytes. Off and on refer to tree shaking.",
    ],
    joinWith("\n"),
    tap(console.log),
    () => results.flat(),
    tap(console.table),
  );

export const benchmark = () =>
  pipe(
    keys(SERVICES),
    // One at a time: a failure would stop the other ones before they remove their directory.
    map.series(measureBoth),
    tap(report),
  );

run({ main: import.meta.main, command: benchmark });
