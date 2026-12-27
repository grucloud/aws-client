import { styleText } from "node:util";
import { execFileSync } from "node:child_process";
import {
  mkdtempDisposableSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, join, resolve } from "node:path";
import { gzipSync } from "node:zlib";
import { build } from "esbuild";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

const root = resolve(import.meta.dirname, "..");

const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));

const versions = readJson(join(root, "package.json")).devDependencies;

const pack = (directory, destination) => {
  const filename = execFileSync(
    "npm",
    ["pack", "--silent", "--ignore-scripts", "--pack-destination", destination],
    { cwd: join(root, directory), encoding: "utf8" },
  ).trim();
  return join(destination, filename);
};

const diskBytes = (directory) =>
  readdirSync(directory, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .reduce(
      (total, entry) =>
        total + statSync(join(entry.parentPath, entry.name)).size,
      0,
    );

const install = (directory, dependencies) => {
  writeFileSync(join(directory, "package.json"), '{"private":true}');
  execFileSync(
    "npm",
    [
      "install",
      "--ignore-scripts",
      "--no-audit",
      "--no-fund",
      "--prefer-offline",
      "--no-save",
      ...dependencies,
    ],
    { cwd: directory, stdio: ["ignore", "ignore", "inherit"] },
  );
};

const remainingOperations = (service, contents, treeShaking) => {
  const { model, ...operations } = require(
    join(root, "clients", service, "operations.js"),
  );
  const names = Object.keys(operations);
  const code = Buffer.from(contents).toString();
  const retained = names.filter((name) =>
    code.includes('action:"' + name + '"'),
  );
  // As in the AWS SDK, the client of S3 needs CreateSession for the directory buckets.
  const expected =
    service === "ec2" ? "DescribeInstances" : "CreateSession,ListObjectsV2";
  if (treeShaking && retained.sort().join() !== expected)
    throw new Error("Unexpected retained operations: " + retained.join(", "));
  return retained.length + "/" + names.length + " operations";
};

const bundle = async ({
  directory,
  source,
  treeShaking,
  service,
  provider,
}) => {
  const result = await build({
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
  const { contents } = result.outputFiles[0];
  const filename = join(
    directory,
    provider + "-" + (treeShaking ? "on.cjs" : "off.cjs"),
  );
  writeFileSync(filename, contents);
  const example = require(filename);
  if (typeof Object.values(example)[0] !== "function")
    throw new Error("Missing example export");
  const inputs = Object.values(result.metafile.outputs)[0].inputs;
  const commands = Object.entries(inputs).filter(
    ([path, stats]) =>
      path.includes("/client-" + service + "/dist-es/commands/") &&
      path.endsWith("Command.js") &&
      stats.bytesInOutput > 0,
  );
  const schema =
    inputs["node_modules/@grucloud/aws-client-" + service + "/operations.js"];
  return {
    bytes: contents.length,
    gzip: gzipSync(contents).length,
    retained:
      provider === "aws"
        ? commands.map(([path]) => basename(path, "Command.js")).join(", ")
        : remainingOperations(service, contents, treeShaking) +
          " (" +
          schema.bytesInOutput +
          " B)",
  };
};

const measure = async (service, provider, directory) => {
  const modules = join(directory, "node_modules");
  const source = readFileSync(
    join(import.meta.dirname, service, provider + ".js"),
    "utf8",
  );
  const options = { service, provider, directory, source };
  const [off, on] = await Promise.all(
    [false, true].map((treeShaking) => bundle({ ...options, treeShaking })),
  );
  const name =
    provider === "aws"
      ? "@aws-sdk/client-" + service
      : "@grucloud/aws-client-" + service;
  return {
    service,
    provider,
    version: readJson(join(modules, name, "package.json")).version,
    disk: diskBytes(modules),
    off: off.bytes,
    on: on.bytes,
    gzip: on.gzip,
    shaken: reduction(on.bytes, off.bytes),
    retained: on.retained,
  };
};

const reduction = (smaller, larger) =>
  ((1 - smaller / larger) * 100).toFixed(1) + "%";

const comparison = (local, aws) => {
  const percent = Math.abs(1 - local / aws) * 100;
  if (percent < 0.05) return "about equal";
  if (local > aws) return percent.toFixed(1) + "% larger";
  const label = percent.toFixed(1) + "% smaller";
  return process.stdout.isTTY ? styleText("bold", label) : "**" + label + "**";
};

const savings = [];

using archives = mkdtempDisposableSync(join(tmpdir(), "aws-archives-"));
const core = pack("src", archives.path);
const handler = pack("node-http-handler", archives.path);
// The packages of this repository which a client needs may not be published yet.
const localPackages = (service) => {
  const { dependencies } = readJson(
    join(root, "clients", service, "package.json"),
  );
  return dependencies["@grucloud/node-http-handler"] ? [core, handler] : [core];
};
const rows = [];
for (const service of ["ec2", "s3"]) {
  const sdk = "@aws-sdk/client-" + service;
  const client = pack("clients/" + service, archives.path);
  using localDir = mkdtempDisposableSync(join(tmpdir(), "grucloud-size-"));
  using sdkDir = mkdtempDisposableSync(join(tmpdir(), "sdk-size-"));
  install(localDir.path, [...localPackages(service), client]);
  install(sdkDir.path, [sdk + "@" + versions[sdk]]);
  const [local, aws] = await Promise.all([
    measure(service, "grucloud", localDir.path),
    measure(service, "aws", sdkDir.path),
  ]);
  rows.push(local, aws);
  savings.push(
    service.toUpperCase() +
      "  Installed " +
      comparison(local.disk, aws.disk) +
      "  Bundle " +
      comparison(local.on, aws.on) +
      "  Gzip " +
      comparison(local.gzip, aws.gzip),
  );
}
console.log("GruCloud compared with AWS SDK v3");
console.log(savings.join("\n"));
console.log("Sizes in bytes. Off and on refer to tree shaking.");
console.table(rows);
