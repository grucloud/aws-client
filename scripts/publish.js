import { spawn } from "node:child_process";
import { once } from "node:events";
import {
  callProp,
  eq,
  first,
  get,
  map,
  pipe,
  reject,
  switchCase,
  tap,
  values,
} from "riocuru";
import { run } from "./schema.js";

const registry = "https://registry.npmjs.org/";

const failed = (what) => (code) =>
  reject(new Error(`${what} failed with code ${code}`));

const start = ({ args, stdout }) =>
  spawn("npm", args, { stdio: ["inherit", stdout, "inherit"] });

const waitForClose = (child) => once(child, "close");

const npmPublish =
  (options) =>
  ({ name }) =>
    pipe(
      {
        args: [
          "publish",
          "--workspace",
          name,
          "--access",
          "public",
          ...options,
        ],
        stdout: "inherit",
      },
      start,
      waitForClose,
      first,
      switchCase(eq(0), undefined, failed(`npm publish of ${name}`)),
    );

// [{ name, version }], in the order of the workspaces: a package comes after its dependencies.
export const listPackages = pipe(
  () => ({
    args: ["pkg", "get", "name", "version", "--workspaces", "--json"],
    stdout: "pipe",
  }),
  start,
  get("stdout"),
  Array.fromAsync,
  callProp("join", ""),
  JSON.parse,
  values,
);

const toUrl = ({ name, version }) =>
  `${registry}${name.replace("/", "%2f")}/${version}`;

const isPublished = (npmPackage) =>
  pipe(
    npmPackage,
    toUrl,
    (url) => fetch(url, { signal: AbortSignal.timeout(30000) }),
    get("status"),
    switchCase(
      eq(200),
      true,
      eq(404),
      false,
      failed(`npm registry request for ${npmPackage.name}`),
    ),
  );

const logPublished = tap(({ name, version }) =>
  console.log(`${name}@${version} is already published`),
);

// Skips the versions which npm already has: the same release can run again after a failure.
export const publishPackages = (publish) =>
  map.pool(1, switchCase(isPublished, logPublished, tap(publish)));

const publishAll = (options) =>
  pipe({}, listPackages, publishPackages(npmPublish(options)));

run({ main: import.meta.main, command: publishAll });
