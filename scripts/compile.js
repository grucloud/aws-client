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

const shape =
  ({ shapes, direction }) =>
  ({ target }) =>
    describe({ shapes, direction })(
      shapes[target] ?? { type: "structure", members: {} },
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
    ({ type }) => scalar[type],
  );

const operations = (inputName) => (shapes) =>
  pipe(
    shapes,
    Object.entries,
    filter(([, def]) => type("operation")(def)),
    map(([id, { input, output }]) => [
      id.split("#")[1],
      [
        shape({ shapes, direction: inputName })(input),
        shape({ shapes, direction: wire })(output),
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
      operations: operations(inputName(service)),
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
