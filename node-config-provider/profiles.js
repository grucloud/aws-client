import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import {
  pipe,
  all,
  applyTo,
  first,
  get,
  map,
  filter,
  flatMap,
  find,
  groupBy,
  callProp,
  switchCase,
  tryCatch,
  when,
  or,
  eq,
} from "riocuru";
import { parseIni } from "./parseIni.js";

const readText = (encoding) => (file) => readFile(file, encoding);

const absolute = when(callProp("startsWith", "~/"), (path) =>
  join(homedir(), path.slice(2)),
);

const toObject = pipe(
  map(({ name, value }) => [name, value]),
  Object.fromEntries,
);

// The sections of a file, by name. A file which cannot be read has none.
const readSections = tryCatch(
  pipe(
    readText("utf8"),
    parseIni,
    groupBy("section"),
    Array.from,
    map(([name, settings]) => [name, toObject(settings)]),
  ),
  () => [],
);

const isDefault = eq(first, "default");

const isTyped = ([name]) => /^(profile|sso-session|services)\./.test(name);

// In the config file, dev is [profile dev], but default may be [default].
const configSections = (sections) =>
  pipe(
    [filter(isDefault), filter(isTyped)],
    flatMap(applyTo(sections)),
    map(([name, values]) => [name.replace(/^profile\./, ""), values]),
  );

const pathOf = pipe(
  all([
    get("path"),
    ({ variable }) => process.env[variable],
    ({ name }) => join(homedir(), ".aws", name),
  ]),
  find(Boolean),
  absolute,
);

export const configPath = ({ configFilepath }) =>
  pathOf({
    path: configFilepath,
    variable: "AWS_CONFIG_FILE",
    name: "config",
  });

export const credentialsPath = ({ filepath }) =>
  pathOf({
    path: filepath,
    variable: "AWS_SHARED_CREDENTIALS_FILE",
    name: "credentials",
  });

export const loadFiles = all({
  config: pipe(
    configPath,
    readSections,
    configSections,
    (sections) => new Map(sections),
  ),
  credentials: pipe(
    credentialsPath,
    readSections,
    (sections) => new Map(sections),
  ),
});

export const profileName = pipe(
  all([get("profile"), () => process.env.AWS_PROFILE, () => "default"]),
  find(Boolean),
);

// The credentials file wins. A profile in neither file is undefined.
export const findProfile = ({ config, credentials }) =>
  switchCase(
    or(
      (name) => config.has(name),
      (name) => credentials.has(name),
    ),
    (name) => ({ ...config.get(name), ...credentials.get(name) }),
    undefined,
  );
