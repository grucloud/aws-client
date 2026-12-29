import { execFile, spawn } from "node:child_process";
import { once } from "node:events";
import { text } from "node:stream/consumers";
import { setTimeout as delay } from "node:timers/promises";
import { promisify, stripVTControlCharacters } from "node:util";
import {
  all,
  and,
  callProp,
  eq,
  first,
  forEach,
  get,
  includes,
  isEmpty,
  noop,
  last,
  objOf,
  pipe,
  reject,
  size,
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
const terminalArgs = (args) =>
  pipe(
    process,
    switchCase(
      eq(get("platform"), "linux"),
      () => [
        "-qec",
        'exec npm trust list "$TRUST_PACKAGE" --no-color --no-json ' + registry,
        "/dev/null",
      ],
      () => ["-q", "/dev/null", "npm", ...args],
    ),
  );

const interactiveList = (args) =>
  pipe(
    args,
    terminalArgs,
    (params) =>
      spawn("script", params, {
        stdio: ["inherit", "pipe", "inherit"],
        env: { ...process.env, TRUST_PACKAGE: args[2] },
      }),
    tap((child) => {
      child.stdout.pipe(process.stdout, { end: false });
    }),
    all({
      status: pipe(waitForClose, first),
      stdout: pipe(get("stdout"), text, stripVTControlCharacters),
    }),
  );

const interactiveNpm = switchCase(
  eq(get(1), "list"),
  interactiveList,
  pipe(
    (args) => spawn("npm", args, { stdio: "inherit" }),
    waitForClose,
    first,
    objOf("status"),
  ),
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
    tap(() => console.log("Approve npm authentication in your browser.")),
    interactive,
    unless(succeeded, failed(name)),
  );

// Only an explicit empty response permits a write.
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
    callProp("trim"),
    switchCase(
      (output) => /^type: \S+/m.test(output),
      true,
      pipe(
        callProp("split", /\r?\n/),
        last,
        eq(`No trust configurations found for package (${options.name})`),
      ),
      false,
      () =>
        reject(
          new Error("Unexpected npm trust list output for " + options.name),
        ),
    ),
  );

const writeTrust = (options) =>
  pipe(
    options,
    get("name"),
    create,
    options.execute,
    switchCase(
      succeeded,
      noop,
      hasCode("EOTP"),
      pipe(() => create(options.name), authenticate(options)),
      hasCode("E409"),
      pipe(
        () => readTrust(options),
        unless(Boolean, () =>
          reject(new Error("Unconfirmed trust conflict for " + options.name)),
        ),
      ),
      failed(options.name),
    ),
  );

const terminalAvailable = and(get("stdin.isTTY"), get("stdout.isTTY"));
const pause = (wait) => pipe(() => 2000, wait);

export const configureTrust = ({
  execute = npm,
  interactive = interactiveNpm,
  terminal = terminalAvailable(process),
  wait = delay,
  dryRun = false,
} = {}) =>
  forEach.series(({ name }) =>
    pipe(
      { name, execute, interactive, terminal },
      readTrust,
      switchCase(
        Boolean,
        tap(() => console.log("Skipping existing trust", name)),
        () => dryRun,
        tap(() => console.log("Would configure", name)),
        pipe(
          pause(wait),
          () => ({ name, execute, interactive, terminal }),
          writeTrust,
          tap(() => console.log("Configured", name)),
        ),
      ),
      pause(wait),
    ),
  );

const command = pipe(
  switchCase(
    isEmpty,
    false,
    and(eq(size, 1), eq(first, "--dry-run")),
    true,
    () => reject(new Error("Usage: npm run release:trust [-- --dry-run]")),
  ),
  (dryRun) => pipe({}, listPackages, configureTrust({ dryRun })),
);

run({ main: import.meta.main, command });
