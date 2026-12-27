import {
  all,
  and,
  assign,
  callProp,
  eq,
  filter,
  filterOut,
  find,
  first,
  get,
  identity,
  isEmpty,
  isIn,
  last,
  map,
  not,
  or,
  pipe,
  prepend,
  some,
  switchCase,
  when,
} from "riocuru";
import {
  DATE_TIME,
  findShape,
  HTTP_DATE,
  scalar,
  targetOf,
  type,
  wire,
} from "./shapes.js";

// The operations of the REST-XML protocol: each field of the input and of the output
// is in the path, the query string, a header or the body. See README.md for the format.

export const trait = (name) => get(["traits", `smithy.api#${name}`]);

const has = (key) => (value) => Object.hasOwn({ ...value }, key);

export const hasTrait = (name) =>
  pipe(get("traits"), has(`smithy.api#${name}`));

const label = (key) => pipe(String, when(not(eq(key)), prepend(key + ":")));

const isTimestamp = type("timestamp");

const scalarOf = (defaultFormat) =>
  switchCase(
    isTimestamp,
    pipe(
      trait("timestampFormat"),
      (format = defaultFormat) => format,
      switchCase(eq("http-date"), HTTP_DATE, DATE_TIME),
    ),
    ({ type }) => scalar[type],
  );

export const members = pipe(get("members"), Object.entries);

const isAttribute = hasTrait("xmlAttribute");

const elementName = ([key, member]) =>
  pipe(
    member,
    wire(key),
    when(() => isAttribute(member), prepend("@")),
    label(key),
  );

// A list has the name of its elements, empty when they have no parent.
const listOf =
  ({ shapes, flattened }) =>
  ({ member }) => [
    bodyShape(shapes)(member),
    pipe(
      member,
      wire("member"),
      when(() => flattened, ""),
    ),
  ];

const bodyFields = (shapes) =>
  pipe(
    map((entry) => [elementName(entry), pipe(entry, last, bodyShape(shapes))]),
    Object.fromEntries,
  );

const bodyShape = (shapes) => (member) =>
  pipe(
    member,
    targetOf({ shapes }),
    findShape,
    switchCase(
      or(type("structure"), type("union")),
      pipe(members, bodyFields(shapes)),
      type("list"),
      listOf({ shapes, flattened: hasTrait("xmlFlattened")(member) }),
      scalarOf("date-time"),
    ),
  );

// Lists in a header or in the query string are only lists of strings.
const simpleShape = ({ shapes, format }) =>
  pipe(
    targetOf({ shapes }),
    findShape,
    switchCase(type("list"), () => [0], scalarOf(format)),
  );

export const boundTo = ({ shapes, binding, format }) =>
  pipe(
    members,
    filter(pipe(last, hasTrait(binding))),
    map(([key, member]) => [
      label(key)(trait(binding)(member)),
      simpleShape({ shapes, format })(member),
    ]),
    Object.fromEntries,
  );

const prefixOf = pipe(
  members,
  find(pipe(last, hasTrait("httpPrefixHeaders"))),
  switchCase(
    Boolean,
    ([key, member]) => [key, trait("httpPrefixHeaders")(member)],
    undefined,
  ),
);

export const nameOf = pipe(callProp("split", "#"), last);

const rootName = ({ shape, member }) =>
  pipe(
    member,
    get("target"),
    nameOf,
    (name) => wire(name)(shape),
    (name) => wire(name)(member),
  );

// [field, shape, name of the root element]
const payloadOf = (shapes) =>
  pipe(
    members,
    find(pipe(last, hasTrait("httpPayload"))),
    switchCase(
      Boolean,
      ([key, member]) =>
        pipe(
          member,
          targetOf({ shapes }),
          findShape,
          switchCase(
            or(type("structure"), type("union")),
            (shape) => [
              key,
              bodyShape(shapes)(member),
              rootName({ shape, member }),
            ],
            (shape) => [key, scalar[shape.type]],
          ),
        ),
      undefined,
    ),
  );

const BINDINGS = [
  "httpHeader",
  "httpLabel",
  "httpPayload",
  "httpPrefixHeaders",
  "httpQuery",
  "httpResponseCode",
];

export const isBound = ([, member]) =>
  pipe(
    BINDINGS,
    some((binding) => hasTrait(binding)(member)),
  );

const bodyOf = (shapes) =>
  pipe(members, filterOut(isBound), bodyFields(shapes));

export const withoutEmpty = pipe(
  Object.entries,
  filterOut(pipe(last, isEmpty)),
  Object.fromEntries,
);

const sections =
  (shapes) =>
  ({ target }) =>
    pipe(
      { shapes, target },
      findShape,
      all({
        query: boundTo({ shapes, binding: "httpQuery", format: "date-time" }),
        headers: boundTo({
          shapes,
          binding: "httpHeader",
          format: "http-date",
        }),
        prefix: prefixOf,
        payload: payloadOf(shapes),
        body: bodyOf(shapes),
      }),
      withoutEmpty,
    );

const CHECKSUM = "aws.protocols#httpChecksum";
const UNWRAPPED = "aws.customizations#s3UnwrappedXmlOutput";

// The model only has the text of this date, the AWS SDK takes a Date.
const expiresAsDate = when(
  pipe(get("headers"), has("Expires")),
  assign({
    headers: ({ headers }) => ({ ...headers, Expires: HTTP_DATE }),
  }),
);

const compileOperation = (shapes) =>
  pipe(
    all({
      http: pipe(trait("http"), ({ method, uri }) => [
        method,
        ...uri.split("?"),
      ]),
      input: pipe(get("input"), sections(shapes), expiresAsDate),
      output: pipe(get("output"), sections(shapes)),
      checksum: get(["traits", CHECKSUM, "requestChecksumRequired"]),
      unwrapped: pipe(
        get(["traits", UNWRAPPED]),
        switchCase(Boolean, true, undefined),
      ),
    }),
  );

// These operations are only for the directory buckets, which have other endpoints and sessions.
const DIRECTORY = ["CreateSession", "ListDirectoryBuckets"];

export const isEventStream =
  (shapes) =>
  ({ output }) =>
    pipe(
      { shapes, ...output },
      findShape,
      members,
      map(([, { target }]) => findShape({ shapes, target })),
      some(and(type("union"), hasTrait("streaming"))),
    );

const isUnsupported = (shapes) =>
  or(
    pipe(first, nameOf, isIn(DIRECTORY)),
    pipe(last, hasTrait("endpoint")),
    pipe(last, isEventStream(shapes)),
  );

export const restXmlOperations = (shapes) =>
  pipe(
    shapes,
    Object.entries,
    filter(pipe(last, type("operation"))),
    filterOut(isUnsupported(shapes)),
    map(([id, operation]) => [nameOf(id), compileOperation(shapes)(operation)]),
    Object.fromEntries,
  );
