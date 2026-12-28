import {
  all,
  and,
  assign,
  eq,
  filter,
  filterOut,
  find,
  first,
  get,
  isEmpty,
  last,
  map,
  pipe,
  switchCase,
  unless,
} from "riocuru";
import {
  boundTo,
  eventsOf,
  hasTrait,
  isBound,
  members,
  nameOf,
  trait,
  withEvents,
  withoutEmpty,
} from "./compileRestXml.js";
import { findShape, targetOf, type } from "./shapes.js";

// The operations of the REST-JSON protocol when the fields are also in the path, the
// query string and the headers. See README.md for the format.
// describe: a structure => its shape

const bodyOf = (describe) =>
  pipe(
    assign({
      members: pipe(members, filterOut(isBound), Object.fromEntries),
    }),
    describe,
  );

const nameOfBound = (binding) =>
  pipe(members, find(pipe(last, hasTrait(binding))), first);

const isListMapValue = (shapes) =>
  pipe(
    last,
    targetOf({ shapes }),
    findShape,
    get("value"),
    targetOf({ shapes }),
    findShape,
    type("list"),
  );

const queryMapOf = (shapes) =>
  pipe(
    members,
    find(pipe(last, hasTrait("httpQueryParams"))),
    unless(
      isEmpty,
      switchCase(
        isListMapValue(shapes),
        pipe(first, (name) => [name]),
        first,
      ),
    ),
  );

const payloadOf = ({ shapes, describe }) =>
  pipe(
    members,
    find(pipe(last, hasTrait("httpPayload"))),
    unless(
      isEmpty,
      pipe(
        all({
          name: first,
          shape: pipe(last, targetOf({ shapes }), findShape),
        }),
        switchCase(
          pipe(get("shape"), and(type("blob"), hasTrait("streaming"))),
          ({ name, shape }) => [name, describe(shape), "stream"],
          ({ name, shape }) => [name, describe(shape)],
        ),
      ),
    ),
  );

const headersOf = (shapes) =>
  boundTo({ shapes, binding: "httpHeader", format: "http-date" });

const sections = ({ shapes, describe }) =>
  pipe(
    targetOf({ shapes }),
    findShape,
    all({
      query: boundTo({ shapes, binding: "httpQuery", format: "date-time" }),
      queryMap: queryMapOf(shapes),
      headers: headersOf(shapes),
      status: nameOfBound("httpResponseCode"),
      payload: payloadOf({ shapes, describe }),
      events: eventsOf({
        shapes,
        shapeOf: pipe(targetOf({ shapes }), findShape, describe),
      }),
      body: bodyOf(describe),
    }),
    withEvents,
    withoutEmpty,
  );

const compileOperation = (options) =>
  pipe(
    all({
      http: pipe(trait("http"), ({ method, uri }) => [method, uri]),
      input: pipe(get("input"), sections(options)),
      output: pipe(get("output"), sections(options)),
      hostPrefix: get(["traits", "smithy.api#endpoint", "hostPrefix"]),
    }),
    Object.entries,
    filterOut(pipe(last, eq(undefined))),
    Object.fromEntries,
  );

export const restJsonOperations = ({ shapes, describe }) =>
  pipe(
    shapes,
    Object.entries,
    filter(pipe(last, type("operation"))),
    map(
      all([
        pipe(first, nameOf),
        pipe(last, compileOperation({ shapes, describe })),
      ]),
    ),
    Object.fromEntries,
  );

const isConverted = pipe(last, JSON.stringify, (text) =>
  /(^|[:[,])[3-9]/.test(text),
);

const convertedBody = (describe) =>
  pipe(
    bodyOf(describe),
    Object.entries,
    filter(isConverted),
    Object.fromEntries,
  );

const isPlain = pipe(
  last,
  ({ body, headers }) => ({ ...body, ...headers }),
  isEmpty,
);

// { TooManyRequestsException: { body, headers } }: the errors with fields which are not
// the ones of the JSON, such as bytes, dates and headers.
export const errorShapes = ({ shapes, describe }) =>
  pipe(
    shapes,
    Object.entries,
    filter(pipe(last, hasTrait("error"))),
    map(
      all([
        pipe(first, nameOf),
        pipe(
          last,
          all({ body: convertedBody(describe), headers: headersOf(shapes) }),
        ),
      ]),
    ),
    filterOut(isPlain),
    Object.fromEntries,
  );
