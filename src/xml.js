import { field } from "./query.js";
import { SaxesParser } from "saxes";
import {
  pipe,
  eq,
  get,
  map,
  filter,
  isPlainObject,
  switchCase,
  tap,
  callProp,
  reject,
  tryCatch,
  when,
  isEmpty,
  find,
  last,
  size,
  and,
} from "riocuru";

const element = (name) => ({ name, text: "", children: [] });

const append = (stack) => (text) => (last(stack).text += text);

const push = (stack) => (node) => stack.push(node);

const open = (stack) =>
  pipe(get("name"), callProp("split", ":"), last, element, push(stack));

const close = (stack) =>
  pipe(
    () => stack.pop(),
    (node) => last(stack).children.push(node),
  );

const on = (event) => (handler) => tap(callProp("on", event, handler));

const parse =
  (stack = [element("")]) =>
  (xml) =>
    pipe(
      xml,
      () => new SaxesParser(),
      pipe(stack, open, on("opentag")),
      pipe(stack, append, on("text")),
      pipe(stack, append, on("cdata")),
      pipe(stack, close, on("closetag")),
      callProp("write", xml),
      callProp("close"),
      () => stack[0].children[0],
    );

const children = (name) => pipe(get("children"), filter(eq(get("name"), name)));

const child = (name) => pipe(get("children", []), find(eq(get("name"), name)));

const text = (name) => pipe(child(name), get("text"));

const decode = (member) =>
  switchCase(
    isPlainObject,
    (shape) => (node) =>
      pipe(
        shape,
        Object.entries,
        map(field),
        filter(({ name }) => child(name)(node)),
        map(({ key, name, type }) => [
          key,
          pipe(node, child(name), decode(member)(type)),
        ]),
        Object.fromEntries,
      ),
    and(Array.isArray, eq(size, 1)),
    ([type]) => pipe(children(member), map(decode(member)(type))),
    Array.isArray,
    ([key, value, type]) =>
      pipe(
        children("entry"),
        map((entry) => [
          text(key)(entry),
          pipe(entry, child(value), decode(member)(type)),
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

const serviceError = ({ message, name = "ServiceError", metadata, cause }) =>
  pipe(
    message,
    when(isEmpty, "HTTP " + metadata.httpStatusCode),
    (message) =>
      Object.assign(new Error(message, { cause }), {
        name,
        $metadata: metadata,
      }),
    reject,
  );

const failed = ({
  root,
  metadata,
  error = child("Error")(child("Errors")(root) ?? root),
}) =>
  serviceError({
    message: text("Message")(error) ?? root.text,
    name: text("Code")(error),
    metadata,
  });

// A proxy or a load balancer may answer with HTML, plain text or nothing.
const unreadable =
  ({ status }) =>
  (cause) =>
    serviceError({
      message: "HTTP " + status + ": the response is not valid XML",
      metadata: { httpStatusCode: status },
      cause,
    });

const result = ({ response, action, shape, ec2Query }) =>
  switchCase(
    and(() => response.ok, eq(get("root.name"), action + "Response")),
    ({ root, metadata }) => ({
      ...pipe(
        root,
        switchCase(
          () => ec2Query,
          decode("item")(shape),
          pipe(child(action + "Result"), decode("member")(shape)),
        ),
      ),
      $metadata: metadata,
    }),
    failed,
  );

export const read =
  ({ action, shape, ec2Query }) =>
  (response) =>
    pipe(
      response,
      callProp("text"),
      tryCatch(parse(), unreadable(response)),
      (root) => ({
        root,
        metadata: {
          httpStatusCode: response.status,
          requestId:
            text("RequestId")(child("ResponseMetadata")(root)) ??
            text("RequestId")(root) ??
            text("requestId")(root) ??
            text("RequestID")(root),
        },
      }),
      result({ response, action, shape, ec2Query }),
    );
