import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  pipe,
  all,
  applyTo,
  forEach,
  get,
  identity,
  map,
  tap,
  set,
} from "riocuru";
import { saveProfile } from "@grucloud/node-config-provider/saveProfile.js";
import { loadConfig } from "@grucloud/node-config-provider";
import "../../test/fakeAwsEnv.js";

const expect = (expected) => (value) => assert.deepEqual(value, expected);

const removeDirectory = (directory) => rm(directory, { recursive: true });

// The paths of both files, in a directory which does not exist
const createPaths = (t) =>
  pipe(
    join(tmpdir(), "save-profile-"),
    mkdtemp,
    tap((directory) => t.after(() => removeDirectory(directory))),
    (directory) => ({
      configFilepath: join(directory, "aws", "config"),
      filepath: join(directory, "aws", "credentials"),
    }),
  );

const writeText = (text) => (file) => writeFile(file, text);

const readText = (encoding) => (file) => readFile(file, encoding);

// String: map also gives the index, which stat refuses
const modeOf = pipe(String, stat, get("mode"), (mode) =>
  (mode & 0o777).toString(8),
);

const region = "eu-west-1";

const keys = { aws_access_key_id: "KEY", aws_secret_access_key: "a=b/c+d" };

const dev = set("profile", "dev");

const readProfile = pipe(
  dev,
  (options) => loadConfig({ configFileSelector: identity }, options),
  applyTo(),
);

const readAll = pipe(
  createPaths,
  tap(pipe(dev, (options) => saveProfile({ region, ...keys }, options))),
  all({
    config: pipe(get("configFilepath"), readText("utf8")),
    credentials: pipe(get("filepath"), readText("utf8")),
    modes: pipe(all([get("configFilepath"), get("filepath")]), map(modeOf)),
    read: readProfile,
  }),
);

test(
  "creates the files, which only their owner can read",
  pipe(
    readAll,
    expect({
      config: "[profile dev]\nregion = eu-west-1\n",
      credentials:
        "[dev]\naws_access_key_id = KEY\naws_secret_access_key = a=b/c+d\n",
      modes: ["600", "600"],
      read: { region, ...keys },
    }),
  ),
);

const before = `# top
[default]
output=json

# about dev
[profile dev]
s3 =
  region = nested
region=eu-west-1 ; a comment

[profile last]
output = text`;

const edits = [
  {
    title: "replaces a setting, not the one of a group",
    profile: "dev",
    after: before.replace("region=eu-west-1 ; a comment", "region = here"),
  },
  {
    title: "adds a setting to the default profile, without a name",
    after: before.replace("output=json", "output=json\nregion = here"),
  },
  {
    title: "adds a setting at the end",
    profile: "last",
    after: before + "\nregion = here",
  },
  {
    title: "adds a profile",
    profile: "new",
    after: before + "\n[profile new]\nregion = here\n",
  },
];

const edit = ({ t, profile }) =>
  pipe(
    t,
    createPaths,
    get("configFilepath"),
    (path) => ({ profile, configFilepath: join(path, "..", "..", "config") }),
    tap(pipe(get("configFilepath"), writeText(before))),
    tap((options) => saveProfile({ region: "here" }, options)),
    get("configFilepath"),
    readText("utf8"),
  );

test("keeps the other lines", (t) =>
  pipe(
    edits,
    forEach(({ title, profile, after }) =>
      t.test(title, (t) => pipe({ t, profile }, edit, expect(after))),
    ),
  ));

const invalid = [
  { settings: { region: "a\n[profile other]" }, options: { profile: "dev" } },
  { settings: { region: "a" }, options: { profile: "a b" } },
];

test("refuses a value or a name which would change another profile", () =>
  pipe(
    invalid,
    forEach(({ settings, options }) =>
      assert.rejects(saveProfile(settings, options), {
        name: "TypeError",
        message: /without space, and values of one line/,
      }),
    ),
  ));

test("a file which cannot be read is not replaced", () =>
  assert.rejects(
    saveProfile({ region: "a" }, { configFilepath: import.meta.dirname }),
    { code: "EISDIR" },
  ));
