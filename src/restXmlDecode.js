import {
  all,
  assign,
  and,
  callProp,
  eq,
  filter,
  get,
  identity,
  isEmpty,
  isIn,
  isPlainObject,
  keys,
  first,
  map,
  not,
  or,
  pipe,
  switchCase,
  tryCatch,
  unless,
} from "riocuru";
import { readEventStream } from "./eventStream.js";
import { metadataOf } from "./metadata.js";
import { field } from "./query.js";
import { serviceError, unreadable } from "./serviceError.js";
import { child, children, detailsOf, parse, text } from "./xml.js";

// The answers of the REST-XML protocol. See README.md for the shapes.

const toDate = (value) => new Date(value);

// The type => the function which reads the text. No operation of S3 answers with a list in a header.
const fromText = switchCase(
  eq(1),
  () => Number,
  eq(2),
  () => eq("true"),
  isIn([5, 6]),
  () => toDate,
  () => identity,
);

const attributeOf = ({ node, name }) =>
  pipe(node, get(["attributes", name.slice(1)]));

// Without the name of its elements, a list has no parent element.
const elementsOf = switchCase(
  get("type.1"),
  ({ node, name, type }) => pipe(node, child(name), children(type[1])),
  ({ node, name }) => pipe(node, children(name)),
);

const fromList = ({ type, ...rest }) =>
  pipe(
    { type, ...rest },
    elementsOf,
    map((item) => fromNode(type[0])(item)),
  );

const isAttribute = pipe(get("name"), callProp("startsWith", "@"));

const valueOf = switchCase(
  isAttribute,
  attributeOf,
  pipe(get("type"), Array.isArray),
  fromList,
  ({ node, name, type }) => pipe(node, child(name), fromNode(type)),
);

const isPresent = switchCase(isAttribute, attributeOf, ({ node, name }) =>
  child(name)(node),
);

const fromStructure = (shape) => (node) =>
  pipe(
    shape,
    Object.entries,
    map(field),
    map(assign({ node: () => node })),
    filter(isPresent),
    map(all([get("key"), valueOf])),
    Object.fromEntries,
  );

const fromNode = switchCase(isPlainObject, fromStructure, (type) =>
  pipe(get("text"), fromText(type)),
);

export const fromHeaders = ({ output: { headers: shape = {} }, headers }) =>
  pipe(
    shape,
    Object.entries,
    map(field),
    filter(({ name }) => headers.has(name)),
    map(({ key, name, type }) => [
      key,
      pipe(headers, callProp("get", name), fromText(type)),
    ]),
    Object.fromEntries,
  );

const withPrefix = ({ output, headers }) =>
  pipe(
    output,
    get("prefix"),
    ([key, prefix]) => [
      [
        key,
        pipe(
          [...headers],
          filter(pipe(first, callProp("startsWith", prefix))),
          map(([name, value]) => [name.slice(prefix.length), value]),
          Object.fromEntries,
        ),
      ],
    ],
    Object.fromEntries,
  );

const fromPrefix = switchCase(get("output.prefix"), withPrefix, () => ({}));

const parseBody = ({ response }) =>
  pipe(
    response,
    callProp("text"),
    unless(isEmpty, tryCatch(parse(), unreadable({ response, format: "XML" }))),
  );

// The answers to HEAD have no body.
const nameOfStatus = ({ httpStatusCode }) =>
  pipe({ 304: "NotModified", 404: "NotFound" }, get([httpStatusCode]));

const failed = ({ root, metadata, code = text("Code")(root) }) =>
  serviceError({
    message: text("Message")(root) ?? root.text,
    name: code ?? nameOfStatus(metadata),
    code,
    details: detailsOf(root),
    metadata,
  });

const fromRoot = switchCase(
  or(
    pipe(get("root"), isEmpty),
    and(get("operation.unwrapped"), pipe(get("root.text"), isEmpty)),
  ),
  () => ({}),
  // GetBucketLocation: the text of the root is the value, empty for us-east-1.
  get("operation.unwrapped"),
  ({ output, root }) => ({
    [first(keys(output.body))]: root.text,
  }),
  get("output.payload"),
  ({ output: { payload }, root }) => ({
    [payload[0]]: fromNode(payload[1])(root),
  }),
  ({ output, root }) => fromNode(output.body)(root),
);

const fromXml = (context) =>
  pipe(
    context,
    parseBody,
    (root) => ({ ...context, root }),
    // CopyObject and CompleteMultipartUpload may fail after the status 200.
    switchCase(
      or(not(get("response.ok")), eq(get("root.name"), "Error")),
      failed,
      fromRoot,
    ),
  );

const payloadAs = (method) => (context) =>
  pipe(context, get("response"), callProp(method), (value) => ({
    [context.output.payload[0]]: value,
  }));

const streamBody = ({ output, response }) => ({
  [output.payload[0]]: response.body ?? new Blob().stream(),
});

const decode = ({ shape, text }) =>
  pipe(text, switchCase(isEmpty, {}, pipe(parse(), fromNode(shape))));

const eventsOf = ({ output, response }) =>
  readEventStream({ output, response, parse: decode });

const hasXml = or(
  get("output.body"),
  pipe(get("output.payload.1"), isPlainObject),
);

const contentOf = switchCase(
  or(not(get("response.ok")), hasXml),
  fromXml,
  get("output.events"),
  eventsOf,
  and(get("streaming"), eq(get("output.payload.1"), 4)),
  streamBody,
  eq(get("output.payload.1"), 4),
  payloadAs("bytes"),
  eq(get("output.payload.1"), 0),
  payloadAs("text"),
  // Read to the end, the connection can be used again.
  pipe(get("response"), callProp("text"), () => ({})),
);

export const read = ({ operation, streaming }) =>
  pipe(
    all({
      operation: () => operation,
      streaming: () => streaming,
      output: () => operation.output,
      response: identity,
      headers: get("headers"),
      metadata: metadataOf,
    }),
    all([
      fromHeaders,
      fromPrefix,
      contentOf,
      ({ metadata }) => ({ $metadata: metadata }),
    ]),
    map(Object.entries),
    callProp("flat"),
    Object.fromEntries,
  );
