import { operationsSource } from "./operations.js";
import { v3Source } from "./v3.js";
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
  first,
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

// AWS Query answers a code, NotFound, for the error that the model and the AWS SDK
// name NotFoundException. Keep the names that differ: { NotFound: "NotFoundException" }
const errors = pipe(
  Object.entries,
  map(([id, { traits }]) => [
    traits?.["aws.protocols#awsQueryError"]?.code,
    id.split("#")[1],
  ]),
  filter(and(first, ([code, name]) => not(eq(code, name))())),
  Object.fromEntries,
);

const sdkName = pipe(
  values,
  find(type("service")),
  get(["traits", "aws.api#service", "sdkId"]),
);

// { NotFoundException: "client" }, or "server"
const exceptions = pipe(
  Object.entries,
  filter(get(["1", "traits", "smithy.api#error"])),
  map(([id, { traits }]) => [id.split("#")[1], traits["smithy.api#error"]]),
  Object.fromEntries,
);

const hasToken = get(["1", "traits", "smithy.api#idempotencyToken"]);

// { RunInstances: "ClientToken" }, the field that the AWS SDK fills when it is missing
const tokens = (shapes) =>
  pipe(
    shapes,
    Object.entries,
    filter(([, def]) => type("operation")(def)),
    map(([id, { input }]) => [
      id.split("#")[1],
      pipe(
        shapes,
        get([input?.target, "members"], {}),
        Object.entries,
        find(hasToken),
        first,
      ),
    ]),
    filter(get(1)),
    Object.fromEntries,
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
      errors,
      v3: all({ serviceId: sdkName, exceptions, tokens }),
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
    when(pipe(get("errors"), isEmpty), omit(["errors"])),
    when(not(get("v3.serviceId")), omit(["v3"])),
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
  pipe(
    data,
    JSON.parse,
    all({
      [service + ".json"]: () => data,
      "operations.js": operationsSource(service),
      "v3.js": v3Source(service),
    }),
    Object.entries,
    map(([file, source]) =>
      writeFile(new URL(`${service}/${file}`, clients), source),
    ),
    (files) => Promise.all(files),
  );

const compileModels = pipe(select, map(build), map(saveCompiled));

run({ main: import.meta.main, command: compileModels });
