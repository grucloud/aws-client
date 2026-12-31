import assert from "node:assert/strict";
import { execFile, spawn } from "node:child_process";
import { once } from "node:events";
import { glob, writeFile } from "node:fs/promises";
import { dirname, matchesGlob } from "node:path";
import { promisify, isDeepStrictEqual } from "node:util";
import {
  pipe,
  get,
  map,
  filter,
  filterOut,
  forEach,
  some,
  tap,
  when,
  unless,
  switchCase,
  eq,
  isEmpty,
  assign,
  append,
  split,
  sortBy,
  or,
  not,
  all,
  and,
  isIn,
  first,
  trim,
  gte,
  size,
  identity,
  applyTo,
} from "riocuru";
import { run, readText } from "./schema.js";
import { increase, isVersion, satisfies } from "./version.js";

const capture = promisify(execFile);
const git = (...args) => pipe(() => capture("git", args), get("stdout"), trim);
const onEvent = (event) => (child) => once(child, event);
const expect = (expected, message) => (value) =>
  assert.equal(value, expected, message);
const execute = (...command) =>
  pipe(
    command,
    ([program, ...args]) => spawn(program, args, { stdio: "inherit" }),
    onEvent("close"),
    first,
    (code) => assert.equal(code, 0, command.join(" ") + " failed"),
  );
const read = pipe(readText("utf8"), JSON.parse);
const sections = ["dependencies", "optionalDependencies", "peerDependencies"];

const changed =
  (paths) =>
  ({ dir, manifest }) =>
    pipe(
      paths,
      some((path) =>
        pipe(
          ["package.json", "README*", "LICENSE*", ...manifest.files],
          some((pattern) => matchesGlob(path, dir + "/" + pattern)),
        ),
      ),
    );

const updateSection = ({ manifest, section, versions }) =>
  pipe(
    manifest,
    get(section, {}),
    Object.entries,
    filter(([name]) => versions[name]),
    filterOut(([name, range]) => satisfies({ version: versions[name], range })),
    forEach(
      ([name, range]) =>
        (manifest[section][name] = pipe(
          section,
          switchCase(
            eq("peerDependencies"),
            range + " || ^" + versions[name],
            "^" + versions[name],
          ),
        )),
    ),
  );

const bump = ({ workspace, versions, kind }) =>
  pipe(
    workspace,
    get("manifest"),
    structuredClone,
    tap((manifest) =>
      pipe(
        sections,
        forEach((section) => updateSection({ manifest, section, versions })),
      ),
    ),
    switchCase(
      and(
        (manifest) => isDeepStrictEqual(manifest, workspace.manifest),
        not(() => workspace.direct),
      ),
      null,
      (manifest) => ({
        dir: workspace.dir,
        manifest,
        previous: manifest.version,
        direct: workspace.direct,
      }),
    ),
    when(
      Boolean,
      tap(
        (release) =>
          (release.manifest.version = increase({
            version: release.previous,
            kind: pipe(release, switchCase(get("direct"), kind, "patch")),
          })),
      ),
    ),
  );

// Recompute from original versions so cycles never bump a package twice.
const resolvePlan =
  ({ workspaces, kind }) =>
  (versions = {}) =>
    pipe(
      workspaces,
      map((workspace) => bump({ workspace, versions, kind })),
      filter(Boolean),
      (releases) =>
        pipe(
          releases,
          map(({ manifest }) => [manifest.name, manifest.version]),
          Object.fromEntries,
          switchCase(
            (next) => isDeepStrictEqual(next, versions),
            () => releases,
            (next) => resolvePlan({ workspaces, kind })(next),
          ),
        ),
    );

export const plan = ({ workspaces, paths, kind }) =>
  pipe(
    workspaces,
    map(assign({ direct: changed(paths) })),
    all({ workspaces: identity, kind }),
    resolvePlan,
    applyTo(),
  );

const discover = () =>
  pipe(
    "package.json",
    read,
    get("workspaces"),
    map(append("/package.json")),
    glob,
    Array.fromAsync,
    map(all({ dir: dirname, manifest: read })),
    filterOut(get("manifest.private")),
    sortBy(get("manifest.name")),
  );

const clean = pipe(
  git("status", "--porcelain"),
  expect("", "Commit or stash changes before releasing."),
);
const fileOf = ({ dir }) => dir + "/package.json";
const save = (release) =>
  writeFile(fileOf(release), JSON.stringify(release.manifest, null, 2) + "\n");

const publish = ({ tag, releases }) =>
  pipe(
    releases,
    tap(
      pipe(
        git("branch", "--show-current"),
        expect("main", "Release from main"),
      ),
    ),
    tap(clean),
    tap(
      pipe(git("tag", "--list", tag), expect("", "Tag already exists: " + tag)),
    ),
    tap(() => execute("npm", "run", "lint")),
    tap(() => execute("npm", "run", "test:coverage")),
    tap(clean),
    tap(map(save)),
    tap(() =>
      execute(
        "npm",
        "install",
        "--package-lock-only",
        "--ignore-scripts",
        "--no-audit",
        "--no-fund",
      ),
    ),
    map(fileOf),
    tap((files) =>
      execute(
        "git",
        "commit",
        "-m",
        "Release " + tag,
        "--",
        "package-lock.json",
        ...files,
      ),
    ),
    tap(() => execute("git", "tag", tag)),
    tap(() =>
      execute("git", "push", "--atomic", "origin", "main", "refs/tags/" + tag),
    ),
  );

const show = ({ base, tag, releases }) =>
  pipe(
    releases,
    tap(() =>
      console.log(base + " -> " + tag + " (" + releases.length + " packages)"),
    ),
    filter(get("direct")),
    tap(
      forEach(({ manifest, previous }) =>
        console.log(manifest.name + " " + previous + " -> " + manifest.version),
      ),
    ),
    tap((direct) =>
      console.log(
        "Dependency-only patch bumps: " + (releases.length - direct.length),
      ),
    ),
  );

const validate = and(
  pipe(first, isIn(["major", "minor", "patch"])),
  pipe(get(1), isIn([undefined, "--dry-run"])),
  pipe(size, gte(2)),
);
const release = pipe(
  tap((args) =>
    assert(
      validate(args),
      "Usage: npm run release:<major|minor|patch> [-- --dry-run]",
    ),
  ),
  ([kind, option]) => ({ kind, option }),
  assign({
    base: git("describe", "--tags", "--abbrev=0", "--match", "v[0-9]*"),
  }),
  tap(({ base }) => assert(isVersion(base), "Invalid release tag " + base)),
  assign({
    tag: ({ base, kind }) => "v" + increase({ version: base, kind }),
    workspaces: discover,
    paths: pipe(
      get("base"),
      (ref) => git("diff", "--name-only", "--no-renames", ref, "HEAD")(),
      split("\n"),
    ),
  }),
  assign({ releases: plan }),
  tap(show),
  unless(
    or(
      get("option"),
      () => process.env.npm_config_dry_run,
      pipe(get("releases"), isEmpty),
    ),
    publish,
  ),
);
run({ main: import.meta.main, command: release });
