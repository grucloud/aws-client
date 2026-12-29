import { execFile, spawn } from "node:child_process";
import { once } from "node:events";
import { text } from "node:stream/consumers";
import { setTimeout as delay } from "node:timers/promises";
import { parseArgs, promisify, stripVTControlCharacters } from "node:util";
import {
  all,
  and,
  callProp,
  eq,
  first,
  forEach,
  get,
  includes,
  last,
  or,
  pipe,
  reject,
  filter,
  findIndex,
  isIn,
  size,
  uniq,
  identity,
  switchCase,
  tap,
  tryCatch,
  unless,
  when,
} from "riocuru";
import { listPackages } from "./publish.js";
import { run } from "./schema.js";

const registry = "--registry=https://registry.npmjs.org/";
const list = (name) => [
  "trust",
  "list",
  name,
  "--no-color",
  "--no-json",
  "--no-progress",
  registry,
];
const create = (name) => [
  "trust",
  "github",
  name,
  "--repo",
  "grucloud/aws-client",
  "--file",
  "publish.yml",
  "--allow-publish",
  "--yes",
  registry,
];

const capture = promisify(execFile);
const waitForClose = (child) => once(child, "close");

const npm = tryCatch(
  pipe(capture.bind(null, "npm"), all({ stdout: get("stdout"), status: 0 })),
  all({ status: get("code"), stderr: get("stderr") }),
);

// npm requires a terminal for authentication. Give it a pseudo-terminal so
// we can both show the live prompt and read the result without a second lookup.
// /dev/null keeps the transcript (including the login URL) off disk.
// Only fixed arguments enter the shell command. The name comes from the environment.
const linuxCommand = switchCase(
  eq(get(1), "list"),
  'exec npm trust list "$TRUST_PACKAGE" --no-color --no-json --no-progress ' +
    registry,
  'exec npm trust github "$TRUST_PACKAGE" --repo grucloud/aws-client --file publish.yml --allow-publish --yes ' +
    registry,
);

const terminalArgs = (args) =>
  pipe(
    process,
    switchCase(
      eq(get("platform"), "linux"),
      () => ["-qec", linuxCommand(args), "/dev/null"],
      () => ["-q", "/dev/null", "npm", ...args],
    ),
  );

// Use a single consumer so the parser receives every chunk shown to the user.
async function* mirror(stream) {
  for await (const chunk of stream) {
    process.stdout.write(chunk);
    yield chunk;
  }
}

const terminalOutput = pipe(get("stdout"), mirror, text);

const interactiveNpm = (args) =>
  pipe(
    args,
    terminalArgs,
    (params) =>
      spawn("script", params, {
        stdio: ["inherit", "pipe", "inherit"],
        env: { ...process.env, TRUST_PACKAGE: args[2] },
      }),
    all({
      status: pipe(waitForClose, first),
      stdout: terminalOutput,
    }),
  );

const succeeded = eq(get("status"), 0);
const hasCode = (code) => pipe(get("stderr", ""), includes(code));
const failed =
  (name) =>
  ({ status, stderr = "" }) =>
    reject(
      new Error(
        `npm trust failed for ${name} (${status}): ${stderr.match(/code (E\w+)/)?.[1] ?? "check npm login and package permissions"}`,
      ),
    );

// npm opens its browser prompt only with both stdin and stdout on a terminal.
const authenticate = ({ interactive, name, terminal }) =>
  pipe(
    unless(
      () => terminal,
      () =>
        reject(
          new Error(
            `EOTP for ${name}. Run npm run release:trust in an interactive terminal.`,
          ),
        ),
    ),
    tap(() =>
      console.log("Approve npm authentication for", name, "in your browser."),
    ),
    interactive,
  );

// In lookup mode only an explicit empty response permits a write.
const readTrust = (options) =>
  pipe(
    options,
    get("name"),
    list,
    options.execute,
    when(
      hasCode("EOTP"),
      pipe(() => list(options.name), authenticate(options)),
    ),
    unless(succeeded, failed(options.name)),
    get("stdout", ""),
    // Preserve npm's cursor reset and erase as a boundary before stripping ANSI.
    callProp("replaceAll", "\x1b[1G\x1b[0K", "\n"),
    stripVTControlCharacters,
    callProp("trim"),
    switchCase(
      (output) => /^\s*type:\s*\S+/m.test(output),
      true,
      pipe(
        callProp("split", /\r?\n/),
        last,
        callProp("trim"),
        eq(`No trust configurations found for package (${options.name})`),
      ),
      false,
      () =>
        reject(
          new Error("Unexpected npm trust list output for " + options.name),
        ),
    ),
  );

const terminalAvailable = and(get("stdin.isTTY"), get("stdout.isTTY"));
const pause = (wait) => pipe(() => 2000, wait);

// npm rejects a second publisher whose claims overlap an existing one.
// A conflict does not prove the existing permissions are identical.
const conflict = or(
  pipe(get("stderr", ""), includes("E409")),
  pipe(get("stdout", ""), stripVTControlCharacters, includes("E409")),
);

const publisherExists = or(
  pipe(get("stderr", ""), includes("trusted publisher configuration")),
  pipe(
    get("stdout", ""),
    stripVTControlCharacters,
    includes("trusted publisher configuration"),
  ),
);

const writeTrust = (options) =>
  pipe(
    options,
    get("name"),
    create,
    switchCase(
      and(
        () => options.bulk,
        () => options.terminal,
      ),
      options.interactive,
      options.execute,
    ),
    when(
      hasCode("EOTP"),
      pipe(() => create(options.name), authenticate(options)),
    ),
    switchCase(
      succeeded,
      tap(() => console.log("Configured", options.name)),
      conflict,
      switchCase(
        and(() => options.bulk, publisherExists),
        tap(() => console.log("Skipping conflicting publisher", options.name)),
        () => options.bulk,
        failed(options.name),
        pipe(
          () => readTrust(options),
          unless(Boolean, () =>
            reject(new Error("Unconfirmed trust conflict for " + options.name)),
          ),
        ),
      ),
      failed(options.name),
    ),
  );

const checkFirst = (options) =>
  pipe(
    options,
    readTrust,
    switchCase(
      Boolean,
      tap(() => console.log("Skipping existing trust", options.name)),
      () => options.dryRun,
      tap(() => console.log("Would configure", options.name)),
      pipe(pause(options.wait), () => options, writeTrust),
    ),
  );

export const configureTrust = ({
  execute = npm,
  interactive = interactiveNpm,
  terminal = terminalAvailable(process),
  wait = delay,
  dryRun = false,
  bulk = false,
} = {}) =>
  forEach.series(({ name }) =>
    pipe(
      { name, execute, interactive, terminal, wait, bulk, dryRun },
      switchCase(
        and(
          () => bulk,
          () => dryRun,
        ),
        tap(() => console.log("Would request publishing trust for", name)),
        () => bulk,
        pipe(
          tap(() => console.log("Requesting publishing trust for", name)),
          writeTrust,
          pause(wait),
        ),
        pipe(checkFirst, pause(wait)),
      ),
    ),
  );

const fromPackage = (name) => (packages) =>
  pipe(
    packages,
    findIndex(eq(get("name"), name)),
    switchCase(
      eq(-1),
      () => reject(new Error("Unknown workspace: " + name)),
      (index) => packages.slice(index),
    ),
  );

const namedPackages = (names) =>
  pipe(
    filter(pipe(get("name"), isIn(names))),
    unless(eq(size, names.length), () =>
      reject(new Error("Unknown workspace in " + names.join(", "))),
    ),
  );

export const selectPackages = ({ from, names }) =>
  switchCase(
    and(
      () => from,
      () => names.length,
    ),
    () => reject(new Error("Use --from or package names separately.")),
    () => from,
    fromPackage(from),
    () => names.length,
    namedPackages(names),
    identity,
  );

const command = pipe(
  (args) => ({
    args,
    allowPositionals: true,
    options: {
      bulk: { type: "boolean" },
      "dry-run": { type: "boolean" },
      from: { type: "string" },
    },
  }),
  parseArgs,
  ({ values, positionals }) =>
    pipe(
      {},
      listPackages,
      selectPackages({ from: values.from, names: uniq(positionals) }),
      configureTrust({ dryRun: values["dry-run"], bulk: values.bulk }),
    ),
);

run({ main: import.meta.main, command });
