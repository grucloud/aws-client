import { field, isList } from "./query.js";
import { metadataOf } from "./metadata.js";
import { serviceError, unreadable } from "./serviceError.js";
import { parseXml } from "./parseXml.js";
import {
  all,
  and,
  assign,
  callProp,
  eq,
  filter,
  find,
  get,
  isEmpty,
  isPlainObject,
  map,
  not,
  objOf,
  pipe,
  switchCase,
  tryCatch,
  unless,
  trim,
  compact,
} from "riocuru";

export const children = (name) =>
  pipe(get("children"), filter(eq(get("name"), name)));

export const child = (name) =>
  pipe(get("children", []), find(eq(get("name"), name)));

export const text = (name) => pipe(child(name), get("text"));

const decode = switchCase(
  isPlainObject,
  (shape) => (node) =>
    pipe(
      shape,
      Object.entries,
      map(field),
      filter(({ name }) => child(name)(node)),
      map(({ key, name, type }) => [
        key,
        pipe(node, child(name), decode(type)),
      ]),
      Object.fromEntries,
    ),
  isList,
  // AWS names the elements of a list in many ways: item, member, groupId
  ([type]) => pipe(get("children"), map(decode(type))),
  Array.isArray,
  ([key, value, type]) =>
    pipe(
      children("entry"),
      map((entry) => [
        text(key)(entry),
        pipe(entry, child(value), decode(type)),
      ]),
      Object.fromEntries,
    ),
  eq(1),
  () => pipe(get("text"), Number),
  eq(4),
  () => pipe(get("text"), Uint8Array.fromBase64),
  eq(2),
  () => eq(get("text"), "true"),
  eq(3),
  () =>
    ({ text }) =>
      new Date(text),
  () => get("text"),
);

// The name that the AWS SDK gives to an error, the code of AWS when it has none
const errorName = ({ errors, code }) => pipe({ ...errors }, get([code], code));

// { Type: "Sender", BucketName: "my-bucket" }, the fields of an error besides its message
export const detailsOf = pipe(
  get("children", []),
  filter(and(pipe(get("children"), isEmpty), not(eq(get("name"), "Message")))),
  map(({ name, text }) => [name, text]),
  Object.fromEntries,
);

// Without a message, the text of the document: a proxy may answer with <html>down</html>.
// The blanks between the elements are not a message.
export const messageOf = ({ node, root }) =>
  text("Message")(node) ?? pipe(root, get("text", ""), trim);

// As in the AWS SDK, these fields are also in Error.
export const repeated = switchCase(
  text("Code"),
  pipe(
    all({ Type: text("Type"), Code: text("Code"), Message: text("Message") }),
    compact,
    objOf("Error"),
  ),
  () => ({}),
);

const failed = ({
  root,
  metadata,
  errors,
  error = child("Error")(child("Errors")(root) ?? root),
  code = text("Code")(error),
}) =>
  serviceError({
    message: messageOf({ node: error, root }),
    name: errorName({ errors, code }),
    code,
    details: { ...detailsOf(error), ...repeated(error) },
    metadata,
  });

const result = ({ response, action, shape, ec2Query, errors }) =>
  switchCase(
    and(() => response.ok, eq(get("root.name"), `${action}Response`)),
    ({ root, metadata }) => ({
      ...pipe(
        root,
        switchCase(
          () => ec2Query,
          decode(shape),
          pipe(child(`${action}Result`), decode(shape)),
        ),
      ),
      $metadata: metadata,
    }),
    pipe(assign({ errors: () => errors }), failed),
  );

// The id of the headers, or the one which is in the document
const withRequestId = ({ metadata, requestId }) => ({
  ...metadata,
  requestId: metadata.requestId ?? requestId,
});

export const read =
  ({ action, output: shape, ec2Query, errors }) =>
  (response) =>
    pipe(
      response,
      callProp("text"),
      unless(
        isEmpty,
        tryCatch(
          parseXml,
          unreadable({ response, prefix: "XML parse error: " }),
        ),
      ),
      (root) => ({
        root,
        metadata: withRequestId({
          metadata: metadataOf(response),
          requestId:
            text("RequestId")(child("ResponseMetadata")(root)) ??
            text("RequestId")(root) ??
            text("requestId")(root) ??
            text("RequestID")(root),
        }),
      }),
      result({ response, action, shape, ec2Query, errors }),
    );
