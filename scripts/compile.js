import { compact } from "./compact.js";
import { writeFile } from "node:fs/promises";
import { clients, readText, select, validate, run } from "./schema.js";
import { restXmlOperations } from "./compileRestXml.js";
import {
  DATE_TIME,
  findShape,
  scalar,
  targetOf,
  type,
  wire,
} from "./shapes.js";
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

const upper = (name) => name[0].toUpperCase() + name.slice(1);

// EC2 Query uses separate request and response field names.
const requestName = (key) => (member) =>
  member.traits?.["aws.protocols#ec2QueryName"] ?? upper(wire(key)(member));

const fieldName =
  (direction) =>
  ([key, member]) =>
    pipe(member, direction(key), when(not(eq(key)), prepend(key + ":")));

const shape = (config) => pipe(targetOf(config), findShape, describe(config));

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

const hasProtocol = (name) =>
  pipe(values, find(type("service")), get("traits", {}), (traits) =>
    Object.hasOwn(traits, `aws.protocols#${name}`),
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

// The XML namespace of the bodies of REST-XML
const xmlNamespace = switchCase(
  hasProtocol("restXml"),
  pipe(
    values,
    find(type("service")),
    get(["traits", "smithy.api#xmlNamespace", "uri"]),
  ),
  undefined,
);

export const compile = (service) =>
  pipe(
    validate(service),
    all({
      version: pipe(values, find(type("service")), get("version")),
      unsigned,
      xmlNamespace,
      operations: switchCase(
        hasProtocol("restXml"),
        restXmlOperations,
        pipe(
          all({ shapes: identity, restJson: hasProtocol("restJson1") }),
          operations(inputName(service)),
        ),
      ),
    }),
    when(pipe(get("unsigned"), isEmpty), omit(["unsigned"])),
    compact,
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
