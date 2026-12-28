import {
  pipe,
  all,
  applyTo,
  assign,
  callProp,
  eq,
  filter,
  find,
  first,
  get,
  identity,
  isEmpty,
  isIn,
  includes,
  isPlainObject,
  isString,
  last,
  map,
  memoize,
  not,
  omit,
  or,
  prepend,
  some,
  switchCase,
  tryCatch,
  unless,
  values,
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
import { fromHeaders } from "./restXmlDecode.js";
import { metadataOf } from "./metadata.js";
import { serviceError, unreadable } from "./serviceError.js";

// The REST-JSON protocol, for the shapes which are described in README.md

const join = (path) =>
  pipe(
    String,
    when(() => path, prepend(path + ".")),
  );

const toSeconds = (date) => date.getTime() / 1000;

const fromSeconds = (seconds) => new Date(seconds * 1000);

// JSON has no such numbers: they are sent, and answered, as text.
const NOT_FINITE = { NaN, Infinity, "-Infinity": -Infinity };

const isNotFinite = or(Number.isNaN, isIn([Infinity, -Infinity]));

const toNumber = when(isString, (text) => pipe(NOT_FINITE, get([text], text)));

const encoding = {
  names: all({ from: get("key"), to: get("name"), type: get("type") }),
  whenMissing: expectedValue,
  seconds: (path) => switchCase(isDate, toSeconds, expectedDate(path)),
  dateTime: timestamp,
  binary,
  isKept: not(missing),
  number: when(isNotFinite, String),
};

const decoding = {
  names: all({ from: get("name"), to: get("key"), type: get("type") }),
  whenMissing: () => identity,
  seconds: () => fromSeconds,
  dateTime: () => (text) => new Date(text),
  binary: () => (text) => Uint8Array.fromBase64(text),
  isKept: () => true,
  number: toNumber,
};

// The structure which contains the field: a value of DynamoDB contains other values.
export const SELF = 7;

const isRecursive = memoize()(pipe(values, some(includes(SELF))));

// AWS may add a type to the values of DynamoDB: as in the AWS SDK, it is kept as it is.
const unknownFields = switchCase(
  pipe(get("shape"), isRecursive),
  ({ direction, shape, input }) =>
    pipe(
      input,
      omit(
        pipe(
          shape,
          Object.entries,
          map(pipe(field, direction.names, get("from"))),
        ),
      ),
      filter(direction.isKept),
    ),
  () => ({}),
);

// Converts a value, field by field. The fields without a value are left out.
const convertShape = ({ direction, shape, path = "", self }) =>
  switchCase(
    missing,
    direction.whenMissing(path),
    () => isList(shape),
    switchCase(
      not(Array.isArray),
      expectedList(path),
      map((...[value, index]) =>
        pipe(
          value,
          convert({
            direction,
            shape: shape[0],
            path: join(path)(index + 1),
            self,
          }),
        ),
      ),
    ),
    () => Array.isArray(shape),
    // An entry without a value is left out, as the AWS SDK does.
    pipe(
      filter(direction.isKept),
      map((value) =>
        convert({ direction, shape: shape[2], path, self })(value),
      ),
    ),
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
            convert({
              direction,
              shape: type,
              path: join(path)(from),
              self: shape,
            }),
            (value) => [to, value],
          ),
        ),
        Object.fromEntries,
        (known) => ({
          ...known,
          ...unknownFields({ direction, shape, input }),
        }),
      ),
    () => pipe(shape, eq(3)),
    direction.seconds(path),
    () => pipe(shape, eq(5)),
    direction.dateTime(path),
    () => pipe(shape, eq(4)),
    direction.binary(path),
    () => pipe(shape, eq(1)),
    direction.number,
    identity,
  );

const convert = pipe(
  when(eq(get("shape"), SELF), assign({ shape: get("self") })),
  convertShape,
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

// The fields of an error which are not JSON values: bytes, dates, and the headers
const convertedDetails = ({ errorShapes, name, response, content }) =>
  pipe(
    errorShapes,
    get([name], { body: {} }),
    all([
      ({ body }) =>
        pipe(content, convert({ direction: decoding, shape: body })),
      (output) => fromHeaders({ output, headers: response.headers }),
    ]),
    ([body, headers]) => ({ ...body, ...headers }),
  );

const failed = ({
  response,
  content,
  metadata,
  errorShapes,
  name = errorName({ response, content }),
}) =>
  serviceError({
    message: content.message ?? content.Message,
    name,
    details: {
      ...pipe(content, omit(["message", "Message"])),
      ...convertedDetails({ errorShapes, name, response, content }),
    },
    metadata,
  });

// The text of a structure, empty when it has no field
export const decode = ({ shape, text }) =>
  pipe(text, parse, convert({ direction: decoding, shape }));

// An operation without output answers nothing.
const parse = switchCase(isEmpty, () => ({}), JSON.parse);

// A proxy may answer null, which has no field.
const toContent = when(isEmpty, () => ({}));

export const read =
  ({ output: shape, errorShapes }) =>
  (response) =>
    pipe(
      response,
      callProp("text"),
      tryCatch(parse, unreadable({ response })),
      toContent,
      (content) => ({
        response,
        content,
        errorShapes,
        metadata: metadataOf(response),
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
