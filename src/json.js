import {
  pipe,
  all,
  assign,
  callProp,
  eq,
  filter,
  find,
  first,
  get,
  identity,
  isEmpty,
  isPlainObject,
  last,
  map,
  not,
  omit,
  prepend,
  switchCase,
  tryCatch,
  unless,
  when,
} from "riocuru";
import {
  binary,
  expectedDate,
  expectedList,
  expectedValue,
  field,
  isDate,
  isList,
  missing,
  timestamp,
} from "./query.js";
import { serviceError, unreadable } from "./serviceError.js";

// The REST-JSON protocol, for the shapes which are described in README.md

const join = (path) =>
  pipe(
    String,
    when(() => path, prepend(path + ".")),
  );

const toSeconds = (date) => date.getTime() / 1000;

const fromSeconds = (seconds) => new Date(seconds * 1000);

const encoding = {
  names: all({ from: get("key"), to: get("name"), type: get("type") }),
  whenMissing: expectedValue,
  seconds: (path) => switchCase(isDate, toSeconds, expectedDate(path)),
  dateTime: timestamp,
  binary,
};

const decoding = {
  names: all({ from: get("name"), to: get("key"), type: get("type") }),
  whenMissing: () => identity,
  seconds: () => fromSeconds,
  dateTime: () => (text) => new Date(text),
  binary: () => (text) => Uint8Array.fromBase64(text),
};

// Converts a value, field by field. The fields without a value are left out.
const convert = ({ direction, shape, path = "" }) =>
  switchCase(
    missing,
    direction.whenMissing(path),
    () => isList(shape),
    switchCase(
      not(Array.isArray),
      expectedList(path),
      map((...[value, index]) =>
        convert({ direction, shape: shape[0], path: join(path)(index + 1) })(
          value,
        ),
      ),
    ),
    () => Array.isArray(shape),
    map((value) => convert({ direction, shape: shape[2], path })(value)),
    () => isPlainObject(shape),
    (input) =>
      pipe(
        shape,
        Object.entries,
        map(field),
        map(direction.names),
        filter(({ from }) => input[from] != null),
        map(({ from, to, type }) =>
          pipe(
            input,
            get([from]),
            convert({ direction, shape: type, path: join(path)(from) }),
            (value) => [to, value],
          ),
        ),
        Object.fromEntries,
      ),
    () => pipe(shape, eq(3)),
    direction.seconds(path),
    () => pipe(shape, eq(5)),
    direction.dateTime(path),
    () => pipe(shape, eq(4)),
    direction.binary(path),
    identity,
  );

export const encode = ({ shape, input }) =>
  pipe(input, convert({ direction: encoding, shape }), JSON.stringify);

// com.amazonaws.account#AccessDeniedException:http://... => AccessDeniedException
const toCode = pipe(
  callProp("split", ":"),
  first,
  callProp("split", "#"),
  last,
);

const errorName = pipe(
  all([
    ({ response }) => response.headers.get("x-amzn-errortype"),
    get("content.code"),
    get("content.__type"),
  ]),
  find(Boolean),
  unless(isEmpty, toCode),
);

const failed = ({ response, content, metadata }) =>
  serviceError({
    message: content.message ?? content.Message,
    name: errorName({ response, content }),
    details: pipe(content, omit(["message", "Message", "code", "__type"])),
    metadata,
  });

// An operation without output answers nothing.
const parse = switchCase(isEmpty, () => ({}), JSON.parse);

export const read =
  ({ output: shape }) =>
  (response) =>
    pipe(
      response,
      callProp("text"),
      tryCatch(parse, unreadable({ status: response.status, format: "JSON" })),
      (content) => ({
        response,
        content,
        metadata: {
          httpStatusCode: response.status,
          requestId: response.headers.get("x-amzn-requestid") ?? undefined,
        },
      }),
      switchCase(
        get("response.ok"),
        ({ content, metadata }) =>
          pipe(
            content,
            convert({ direction: decoding, shape }),
            assign({ $metadata: () => metadata }),
          ),
        failed,
      ),
    );
