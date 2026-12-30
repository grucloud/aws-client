import { writeFile } from "node:fs/promises";
import {
  callProp,
  flatMap,
  join,
  map,
  pipe,
  tap,
  switchCase,
  lt,
  gt,
} from "riocuru";
import { benchmark, comparison, esbuildVersion } from "../benchmark/run.js";
import core from "../src/package.json" with { type: "json" };
import { run } from "./schema.js";

const output = new URL("../benchmark/README.md", import.meta.url);
const metrics = [
  ["Installed", "disk"],
  ["Bundled", "on"],
  ["Gzipped", "gzip"],
];
const bold = (value) => `**${value}**`;
const bytes = callProp("toLocaleString", "en-US");

const rows = ([local, sdk]) =>
  pipe(
    metrics,
    map(
      ([label, field]) =>
        `| ${local.service.toUpperCase()} | ${label} | ${bytes(local[field])} | ${bytes(sdk[field])} | ${comparison(bold)(field)([local, sdk])} |`,
    ),
  );

const reduction = pipe(
  Number.parseFloat,
  switchCase(
    lt(0),
    (percent) => `**${percent.toFixed(1)}% smaller**`,
    gt(0),
    (percent) => `${(-percent).toFixed(1)}% larger`,
    "No change",
  ),
);

const bundleRow =
  (client) =>
  ({ service, version, off, on, shaken }) =>
    `| ${service.toUpperCase()} | ${client} ${version} | ${bytes(off)} B | ${bytes(on)} B | ${reduction(shaken)} |`;

const bundles = ([local, sdk]) => [
  bundleRow("GruCloud")(local),
  bundleRow("AWS SDK v3")(sdk),
];

const operations = ([local, sdk]) =>
  `| ${local.service.toUpperCase()} | ${local.retained} | ${sdk.retained} |`;

export const markdown = (results) => `# EC2 and S3 client sizes

| Service | Size in bytes | GruCloud | AWS SDK v3 | GruCloud vs AWS |
| --- | --- | ---: | ---: | ---: |
${pipe(results, flatMap(rows), join("\n"))}

## Tree shaking

Each row compares the same minified example with esbuild tree shaking
disabled and enabled. The percentage is relative to the disabled bundle.

| Service | Client | Disabled | Enabled | Reduction |
| --- | --- | ---: | ---: | ---: |
${pipe(results, flatMap(bundles), join("\n"))}

### Retained operations

| Service | GruCloud | AWS SDK v3 |
| --- | --- | --- |
${pipe(results, map(operations), join("\n"))}

With tree shaking enabled, the runner checks GruCloud action names in the
bundle and lists AWS SDK command modules that contribute bytes. The GruCloud
byte count covers only operations.js. S3 needs \`CreateSession\` for directory
buckets. The benchmark fails if the retained GruCloud operations change.

Measured with Node ${process.versions.node}, esbuild ${esbuildVersion} and GruCloud core ${core.version}.

## Run the benchmark

From the repository root with Node 26 and npm, run:

\`\`\`sh
npm run compileBenchmark
\`\`\`

This installs the benchmark tools, runs the examples and regenerates this file.
For console output only, run \`npm --prefix benchmark run bench\` after setup.

The benchmark packs the local core and clients, so changes to the compiled
schemas are included without publishing. It installs each service and provider
in a separate temporary directory. AWS SDK versions come from the root
package.json. Transitive dependencies resolve at install time and can change.
The benchmark loads the bundled exports without sending requests to AWS.

Installed size counts regular files in \`node_modules\`, including dependencies.
Bundle and gzip sizes use minified Node 26 CommonJS output with tree shaking
enabled and ESM entries preferred. The runner also reports sizes with tree
shaking disabled.
`;

const compileBenchmark = pipe(
  benchmark,
  markdown,
  writeFile.bind(null, output),
  tap(() => console.log("Updated benchmark/README.md")),
);

run({ main: import.meta.main, command: compileBenchmark });
