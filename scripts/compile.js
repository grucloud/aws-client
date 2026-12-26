import { format } from "prettier";

import {
  pipe,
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
  callProp,
  and,
  first,
  reject,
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

const inputName = switchCase(
  eq("ec2"),
  () => requestName,
  () => wire,
);

const matches = (service) =>
  pipe(
    Object.entries,
    find(
      and(
        pipe(first, callProp("startsWith", "com.amazonaws." + service + "#")),
        eq(get("1.type"), "service"),
      ),
    ),
  );

export const compile = (service) =>
  pipe(
    get("shapes"),
    switchCase(
      matches(service),
      pipe(
        all({
          version: pipe(values, find(type("service")), get("version")),
          operations: operations(inputName(service)),
        }),
        JSON.stringify,
        (json) => format(json, { parser: "json" }),
      ),
      () =>
        reject(new Error("Service does not match Smithy model: " + service)),
    ),
  );
