import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import {
  pipe,
  all,
  and,
  append,
  assign,
  callProp,
  eq,
  filter,
  filterOut,
  first,
  get,
  isEmpty,
  isIn,
  lt,
  map,
  not,
  or,
  pluck,
  reduce,
  reject,
  some,
  switchCase,
  tap,
  tryCatch,
  unless,
} from "riocuru";
import { readText, sectionName } from "./parseIni.js";
import { configPath, credentialsPath, profileName } from "./profiles.js";

const isSecret = pipe(
  first,
  isIn(["aws_access_key_id", "aws_secret_access_key", "aws_session_token"]),
);

const isMissing = eq(get("code"), "ENOENT");

const read = tryCatch(
  (file) => readFile(file, "utf8"),
  switchCase(isMissing, "", reject),
);

// Each line with its section, and the name of its setting. The indented
// settings belong to a group, such as s3.
const nameOf = switchCase(
  callProp("match", /^\S/),
  pipe(readText, get("setting.1")),
  undefined,
);

const sectionOf = ({ line, section }) =>
  pipe(
    line,
    readText,
    get("header.1"),
    switchCase(Boolean, sectionName, () => section),
  );

// eslint-disable-next-line riocuru/no-multiple-params -- The signature of a reducer.
const addLine = ({ lines, section }, line) =>
  pipe(
    { line, section },
    assign({ section: sectionOf, name: () => nameOf(line) }),
    (parsed) => ({ section: parsed.section, lines: [...lines, parsed] }),
  );

const parseLines = pipe(
  callProp("split", "\n"),
  reduce(addLine, { lines: [] }),
  get("lines"),
);

const isUsed = pipe(get("line"), readText, or(get("header"), get("setting")));

// eslint-disable-next-line riocuru/no-method-wrapper -- The test is made from the context.
const lastIndex = (test) => (lines) => lines.findLastIndex(test);

const newSection = ({ text, header, setting }) =>
  pipe(
    text,
    unless(or(isEmpty, callProp("endsWith", "\n")), append("\n")),
    append(`[${header}]\n${setting}\n`),
  );

const splice = ({ lines, index, count, setting }) =>
  pipe(
    lines,
    pluck("line"),
    callProp("toSpliced", index, count, setting),
    callProp("join", "\n"),
  );

const inSection = ({ sections }) => pipe(get("section"), isIn(sections));

const indexOf = (test) => (context) =>
  pipe(
    context,
    get("lines"),
    lastIndex(pipe(and(inSection(context), test), Boolean)),
  );

// Replaces the setting, or adds it to its section, or adds the section. The
// other lines do not change, comments included.
const setSetting = pipe(
  assign({
    setting: ({ name, value }) => `${name} = ${value}`,
    lines: pipe(get("text"), parseLines),
  }),
  assign({
    current: ({ name, ...context }) =>
      pipe(context, indexOf(eq(get("name"), name))),
    last: indexOf(isUsed),
  }),
  switchCase(
    pipe(get("current"), lt(-1)),
    pipe(assign({ index: get("current"), count: () => 1 }), splice),
    pipe(get("last"), lt(-1)),
    pipe(assign({ index: ({ last }) => last + 1, count: () => 0 }), splice),
    newSection,
  ),
);

const applySettings = ({ text, settings, ...target }) =>
  pipe(
    settings,
    reduce(
      (...[text, [name, value]]) =>
        setSetting({ ...target, text, name, value }),
      text,
    ),
  );

// Only the owner can read a new file. An existing one keeps its mode.
const write = ({ file, text }) => writeFile(file, text, { mode: 0o600 });

const save = unless(
  pipe(get("settings"), isEmpty),
  pipe(
    assign({ text: pipe(get("file"), read) }),
    assign({ text: applySettings }),
    tap(pipe(get("file"), dirname, (path) => mkdir(path, { recursive: true }))),
    write,
  ),
);

const targets = {
  config: switchCase(
    eq("default"),
    { header: "default", sections: ["default", "profile.default"] },
    (name) => ({ header: `profile ${name}`, sections: [`profile.${name}`] }),
  ),
  credentials: (name) => ({ header: name, sections: [name] }),
};

const isInvalid = or(
  pipe(get("name"), not(callProp("match", /^[\w\-@+.%:/]+$/))),
  pipe(
    get("settings"),
    some(pipe(get(1), String, callProp("match", /[\r\n]/))),
  ),
);

const invalid = () =>
  reject(
    new TypeError(
      "Expected a profile name without space, and values of one line",
    ),
  );

const configTarget = ({ name, settings, options }) => ({
  ...targets.config(name),
  file: configPath(options),
  settings: pipe(settings, filterOut(isSecret)),
});

const credentialsTarget = ({ name, settings, options }) => ({
  ...targets.credentials(name),
  file: credentialsPath(options),
  settings: pipe(settings, filter(isSecret)),
});

const saveFiles = pipe(
  all([configTarget, credentialsTarget]),
  map.series(save),
  () => undefined,
);

// Like "aws configure set" for several settings: the keys go to the credentials
// file, the other settings to the config file.
// eslint-disable-next-line riocuru/no-multiple-params -- The options come last, as in loadConfig.
export const saveProfile = (settings, options = {}) =>
  pipe(
    { settings, options },
    assign({
      name: pipe(get("options"), profileName),
      settings: pipe(get("settings"), Object.entries),
    }),
    switchCase(isInvalid, invalid, saveFiles),
  );
