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
  endsWith,
  startsWith,
} from "riocuru";
import { readEventStream } from "./eventStream.js";
import { metadataOf } from "./metadata.js";
import { field } from "./query.js";
import { serviceError, unreadable } from "./serviceError.js";
import {
  child,
  children,
  detailsOf,
  messageOf,
  repeated,
  text,
} from "./xml.js";
import { parseXml } from "./parseXml.js";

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

const isAttribute = pipe(get("name"), startsWith("@"));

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
          filter(pipe(first, startsWith(prefix))),
          map(([name, value]) => [name.slice(prefix.length), value]),
          Object.fromEntries,
        ),
      ],
    ],
    Object.fromEntries,
  );

const fromPrefix = switchCase(get("output.prefix"), withPrefix, () => ({}));

const parseBody = ({ response, source }) =>
  pipe(
    source,
    unless(
      isEmpty,
      tryCatch(parseXml, unreadable({ response, prefix: "XML parse error: " })),
    ),
  );

// The answers to HEAD have no body. The AWS SDK only names this status.
const nameOfStatus = ({ httpStatusCode }) =>
  pipe({ 404: "NotFound" }, get([httpStatusCode]));

// The id of the headers, or the one of the answer
const withRequestId = ({ root, metadata }) => ({
  ...metadata,
  requestId: metadata.requestId ?? text("RequestId")(root),
});

// The fields of an error which are lists. As in the AWS SDK, they are empty without a value.
const listsOf = ({ errorShapes, code, error }) =>
  pipe(
    { ...errorShapes },
    get([code], {}),
    all([
      pipe(
        Object.entries,
        map(([name, type]) => [field([name, type]).key, []]),
        Object.fromEntries,
      ),
      (shape) => fromNode(shape)(error),
    ]),
    ([empty, lists]) => ({ ...empty, ...lists }),
  );

// The root is the error in S3, and contains it in Route 53.
const failed = ({
  root,
  metadata,
  errorShapes,
  error = child("Error")(root) ?? root,
  code = text("Code")(error),
}) =>
  serviceError({
    message: messageOf({ node: error, root }),
    name: code ?? nameOfStatus(metadata),
    code,
    details: {
      ...detailsOf(root),
      ...detailsOf(error),
      ...repeated(child("Error")(root)),
      ...listsOf({ errorShapes, code, error }),
    },
    metadata: withRequestId({ root, metadata }),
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

const withRoot = assign({ root: parseBody });

// S3 may answer 200 before the end of its work, then fail. As in the AWS SDK, the error
// has the status 503, so the request is sent again.
const isLateError = pipe(
  get("source"),
  callProp("trimEnd"),
  endsWith("</Error>"),
);

const asUnavailable = assign({
  metadata: ({ metadata }) => ({ ...metadata, httpStatusCode: 503 }),
});

// These ones always answer with XML.
const isAborted = and(
  pipe(get("source"), isEmpty),
  pipe(
    get("action"),
    isIn(["CompleteMultipartUpload", "CopyObject", "UploadPartCopy"]),
  ),
);

const aborted = ({ metadata }) =>
  serviceError({
    name: "InternalError",
    message: "S3 aborted request",
    metadata,
  });

const hasXml = or(
  get("output.body"),
  pipe(get("output.payload.1"), isPlainObject),
);

// Read to the end, the connection can be used again.
const fromXml = pipe(
  assign({ source: pipe(get("response"), callProp("text")) }),
  switchCase(
    not(get("response.ok")),
    pipe(withRoot, failed),
    isAborted,
    pipe(asUnavailable, aborted),
    isLateError,
    pipe(asUnavailable, withRoot, failed),
    hasXml,
    pipe(withRoot, fromRoot),
    () => ({}),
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
  pipe(text, switchCase(isEmpty, {}, pipe(parseXml, fromNode(shape))));

const eventsOf = ({ output, response }) =>
  readEventStream({ output, response, parse: decode });

const contentOf = switchCase(
  not(get("response.ok")),
  fromXml,
  get("output.events"),
  eventsOf,
  and(get("streaming"), eq(get("output.payload.1"), 4)),
  streamBody,
  eq(get("output.payload.1"), 4),
  payloadAs("bytes"),
  eq(get("output.payload.1"), 0),
  payloadAs("text"),
  fromXml,
);

export const read = ({ action, operation, streaming, errorShapes }) =>
  pipe(
    all({
      action: () => action,
      operation: () => operation,
      streaming: () => streaming,
      errorShapes: () => errorShapes,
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
