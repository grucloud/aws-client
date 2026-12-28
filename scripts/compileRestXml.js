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
  omit,
  or,
  pipe,
  prepend,
  reject,
  some,
  switchCase,
  unless,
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

const isEventStream = and(type("union"), hasTrait("streaming"));

const checkHeaders = when(
  pipe(members, some(pipe(last, hasTrait("eventHeader")))),
  () => reject(new Error("Unsupported headers in an event")),
);

// [field, shape] for the field which is the whole event, or the shape of the event
const eventOf =
  ({ shapes, shapeOf }) =>
  (member) =>
    pipe(
      member,
      targetOf({ shapes }),
      findShape,
      checkHeaders,
      members,
      find(pipe(last, hasTrait("eventPayload"))),
      switchCase(Boolean, all([first, pipe(last, shapeOf)]), () =>
        shapeOf(member),
      ),
    );

// An answer in several parts: [field, { event: its shape }]
export const eventsOf = ({ shapes, shapeOf }) =>
  pipe(
    members,
    map(([key, member]) => ({
      key,
      shape: findShape({ shapes, target: member.target }),
    })),
    find(pipe(get("shape"), isEventStream)),
    unless(
      isEmpty,
      all([
        get("key"),
        pipe(get("shape.members"), map(eventOf({ shapes, shapeOf }))),
      ]),
    ),
  );

// The events are not a payload which is read at once.
export const withEvents = when(get("events"), omit(["payload"]));

const BINDINGS = [
  "httpHeader",
  "httpLabel",
  "httpPayload",
  "httpPrefixHeaders",
  "httpQuery",
  "httpQueryParams",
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
        events: eventsOf({ shapes, shapeOf: bodyShape(shapes) }),
        body: bodyOf(shapes),
      }),
      withEvents,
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

// The fields of a request which are not elsewhere are in one element.
const inputOf = (shapes) =>
  pipe(
    all({ target: get("target"), input: sections(shapes) }),
    ({ target, input }) => ({
      ...input,
      ...(input.body && { root: nameOf(target) }),
    }),
    expiresAsDate,
  );

const contextParameter = (name) =>
  get(["traits", "smithy.rules#staticContextParams", name, "value"]);

// For a directory bucket: the endpoint of the region, or the one of the zone without a session
const directoryOf = switchCase(
  contextParameter("UseS3ExpressControlEndpoint"),
  "control",
  contextParameter("DisableS3ExpressSessionAuth"),
  "credentials",
  undefined,
);

const checksumOf = switchCase(
  get(["traits", CHECKSUM, "requestChecksumRequired"]),
  true,
  hasTrait("httpChecksumRequired"),
  "md5",
  undefined,
);

const compileOperation = (shapes) =>
  pipe(
    all({
      http: pipe(trait("http"), ({ method, uri }) => [
        method,
        ...uri.split("?"),
      ]),
      input: pipe(get("input"), inputOf(shapes)),
      output: pipe(get("output"), sections(shapes)),
      checksum: checksumOf,
      directory: directoryOf,
      unwrapped: pipe(
        get(["traits", UNWRAPPED]),
        switchCase(Boolean, true, undefined),
      ),
    }),
  );

const isList = pipe(last, Array.isArray);

// { InvalidChangeBatch: { messages: [0, "Message"] } }: the errors with lists. The texts do not
// need a shape.
export const errorLists = (shapes) =>
  pipe(
    shapes,
    Object.entries,
    filter(pipe(last, hasTrait("error"))),
    map(
      all([
        pipe(first, nameOf),
        pipe(
          last,
          bodyOf(shapes),
          Object.entries,
          filter(isList),
          Object.fromEntries,
        ),
      ]),
    ),
    filterOut(pipe(last, isEmpty)),
    Object.fromEntries,
  );

// WriteGetObjectResponse, which has the endpoint of S3 Object Lambda
const isUnsupported = pipe(
  last,
  contextParameter("UseObjectLambdaEndpoint"),
  Boolean,
);

export const restXmlOperations = (shapes) =>
  pipe(
    shapes,
    Object.entries,
    filter(pipe(last, type("operation"))),
    filterOut(isUnsupported),
    map(all([pipe(first, nameOf), pipe(last, compileOperation(shapes))])),
    Object.fromEntries,
  );
