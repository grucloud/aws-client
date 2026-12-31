import { writeFile } from "node:fs/promises";
import {
  append,
  callProp,
  flatMap,
  join,
  map,
  pipe,
  pluck,
  tap,
} from "riocuru";
import { benchmark, comparison, esbuildVersion } from "../benchmark/run.js";
import core from "../aws-client-core/package.json" with { type: "json" };
import { run } from "./schema.js";

const output = new URL("../benchmark/README.md", import.meta.url);
// The fields of the installed and of the bundled size
const FIELDS = ["disk", "on"];

const bold = (value) => `**${value}**`;
// 81416 => 81 kB
const kilobytes = pipe(
  (bytes) => Math.round(bytes / 1000),
  callProp("toLocaleString", "en-US"),
  append(" kB"),
);

const cells = ([local, sdk]) =>
  flatMap((field) => [
    kilobytes(local[field]),
    kilobytes(sdk[field]),
    comparison(bold)(field)([local, sdk]),
  ]);

// "| EC2 | 1,385 kB | 24,886 kB | **18x smaller** | 81 kB | 918 kB | **11x smaller** |"
const row = (results) =>
  pipe(
    FIELDS,
    cells(results),
    (sizes) => [results[0].label, ...sizes],
    join(" | "),
    (line) => `| ${line} |`,
  );

const clientVersion = ([{ label, version }]) => `${label} ${version}`;

const sdkVersions = pipe(
  pluck("1.version"),
  (versions) => [...new Set(versions)],
  join(", "),
);

export const markdown = (results) => `# Client sizes

| Service | GruCloud installed | AWS SDK v3 installed | Installed | GruCloud bundled | AWS SDK v3 bundled | Bundled |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
${pipe(results, map(row), join("\n"))}

- **Installed**: all the files in \`node_modules\` after installing the client, with its dependencies.
  - GruCloud includes the \`/v3\` entry point, which replaces the AWS SDK. These examples do not use it, so it is not in their bundles.
  - The AWS SDK includes its credential providers. The ones of GruCloud are in another package, \`@grucloud/credential-providers\`, which is not counted: \`/v3\` needs it, and the function API does not.
- **Bundled**: the minified file that esbuild makes of an example which calls one operation, without the unused code.
  The GruCloud bundles keep only this operation, and \`CreateSession\` for S3.

Measured with Node ${process.versions.node}, esbuild ${esbuildVersion}, GruCloud core ${core.version} and AWS SDK v3 ${sdkVersions(results)}.
GruCloud clients: ${pipe(results, map(clientVersion), join(", "))}.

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

The bundles are CommonJS for Node 26, and prefer the ESM entries of the packages.
`;

const compileBenchmark = pipe(
  benchmark,
  markdown,
  writeFile.bind(null, output),
  tap(() => console.log("Updated benchmark/README.md")),
);

run({ main: import.meta.main, command: compileBenchmark });
