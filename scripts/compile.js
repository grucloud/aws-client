import { writeFile } from "node:fs/promises";
import { clients, readText, select, validate, run } from "./schema.js";
import { format } from "prettier";

import {
  pipe,
  assign,
  tryCatch,
  all,
  values,
  eq,
  get,
  filter,
  map,
  find,
  switchCase,
  or,
  when,
  not,
  prepend,
  and,
  callProp,
  identity,
  objOf,
  reject,
  isEmpty,
  omit,
} from "riocuru";

const type = (name) => eq(get("type"), name);

const wire = (fallback) => (member) =>
  member.traits?.["smithy.api#xmlName"] ?? fallback;

const upper = (name) => name[0].toUpperCase() + name.slice(1);

// EC2 Query uses separate request and response field names.
const requestName = (key) => (member) =>
  member.traits?.["aws.protocols#ec2QueryName"] ?? upper(wire(key)(member));

const fieldName =
  (direction) =>
  ([key, member]) =>
    pipe(member, direction(key), when(not(eq(key)), prepend(key + ":")));

const scalar = {
  string: 0,
  enum: 0,
  integer: 1,
  long: 1,
  float: 1,
  double: 1,
  boolean: 2,
  timestamp: 3,
  blob: 4,
};

const DATE_TIME = 5;

// smithy.api#String is a string. smithy.api#Unit is a structure without members.
const builtIn = pipe(
  callProp("replace", "smithy.api#", ""),
  callProp("toLowerCase"),
  switchCase(
    eq("unit"),
    () => ({ type: "structure", members: {} }),
    objOf("type"),
  ),
);

const shape =
  (config) =>
  ({ target }) =>
    describe(config)(config.shapes[target] ?? builtIn(target));

const isDateTime = eq(
  get(["traits", "smithy.api#timestampFormat"]),
  "date-time",
);

const describe = (config) =>
  switchCase(
    or(type("structure"), type("union")),
    pipe(
      get("members"),
      Object.entries,
      map((pair) => [
        fieldName(config.direction)(pair),
        shape(config)(pair[1]),
      ]),
      Object.fromEntries,
    ),
    type("list"),
    ({ member }) => [shape(config)(member)],
    type("map"),
    ({ key, value }) => [
      wire("key")(key),
      wire("value")(value),
      shape(config)(value),
    ],
    // JSON has two formats of dates, AWS Query has only this one.
    and(() => config.restJson, isDateTime),
    DATE_TIME,
    ({ type }) => scalar[type],
  );

const isRestJson = pipe(
  values,
  find(type("service")),
  get("traits", {}),
  (traits) => Object.hasOwn(traits, "aws.protocols#restJson1"),
);

// The operations of AWS Query are all sent to the same path.
const path = switchCase(
  get("restJson"),
  ({ traits }) => [traits["smithy.api#http"].uri],
  () => [],
);

const operations =
  (inputName) =>
  ({ shapes, restJson }) =>
    pipe(
      shapes,
      Object.entries,
      filter(([, def]) => type("operation")(def)),
      map(([id, { input, output, traits }]) => [
        id.split("#")[1],
        [
          shape({ shapes, restJson, direction: inputName })(input),
          shape({ shapes, restJson, direction: wire })(output),
          ...path({ restJson, traits }),
        ],
      ]),
      Object.fromEntries,
    );

// The operations which AWS accepts without a signature
const unsigned = pipe(
  Object.entries,
  filter(([, { traits }]) =>
    pipe({ ...traits }, get(["smithy.api#auth"], ["sigv4"]), isEmpty),
  ),
  map(([id]) => id.split("#")[1]),
);

const inputName = switchCase(
  eq("ec2"),
  () => requestName,
  () => wire,
);

export const compile = (service) =>
  pipe(
    validate(service),
    all({
      version: pipe(values, find(type("service")), get("version")),
      unsigned,
      operations: pipe(
        all({ shapes: identity, restJson: isRestJson }),
        operations(inputName(service)),
      ),
    }),
    when(pipe(get("unsigned"), isEmpty), omit(["unsigned"])),
    JSON.stringify,
    (json) => format(json, { parser: "json" }),
  );

const localModel = ({
  service,
  path = new URL(`${service}/smithy.json`, clients),
}) =>
  pipe(
    path,
    tryCatch(readText("utf8"), (error) =>
      reject(
        new Error(
          `Cannot read ${error.path}. Run npm run download -- ${service} first.`,
          { cause: error },
        ),
      ),
    ),
  );

export const build = pipe(
  assign({ raw: localModel }),
  assign({
    data: ({ service, raw }) => pipe(raw, JSON.parse, compile(service)),
  }),
);

const saveCompiled = ({ service, data }) =>
  writeFile(new URL(`${service}/${service}.json`, clients), data);

const compileModels = pipe(select, map(build), map(saveCompiled));

run({ main: import.meta.main, command: compileModels });
