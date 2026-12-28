import {
  pipe,
  all,
  and,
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
  isPlainObject,
  isString,
  last,
  lte,
  map,
  memoize,
  not,
  omit,
  or,
  pick,
  prepend,
  set,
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
import { readEventStream } from "./eventStream.js";
import { fromHeaders } from "./restXmlDecode.js";
import { metadataOf } from "./metadata.js";
import { serviceError, unreadable } from "./serviceError.js";

// The JSON protocols, for the shapes which are described in README.md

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

// The SDK exposes JSON media strings as text until deserializeJSON is called.
const jsonText = unless(isString, JSON.stringify);

const method = (value) => ({
  value,
  enumerable: true,
  writable: true,
  configurable: true,
});

const lazyJson = pipe(jsonText, (text) =>
  Object.defineProperties(new String(text), {
    deserializeJSON: method(() => JSON.parse(text)),
    toJSON: method(() => text),
    toString: method(() => text),
  }),
);

const encoding = {
  json: jsonText,
  names: all({ from: get("key"), to: get("name"), type: get("type") }),
  whenMissing: expectedValue,
  seconds: (path) => switchCase(isDate, toSeconds, expectedDate(path)),
  dateTime: timestamp,
  binary,
  isKept: not(missing),
  number: when(isNotFinite, String),
};

const decoding = {
  json: lazyJson,
  names: all({ from: get("name"), to: get("key"), type: get("type") }),
  whenMissing: () => identity,
  seconds: () => fromSeconds,
  dateTime: () => (text) => new Date(text),
  binary: () => (text) => Uint8Array.fromBase64(text),
  isKept: () => true,
  number: toNumber,
};

// The structure which contains the field: a value of DynamoDB contains other values. 8 is the
// one which contains this structure, and so on.
export const SELF = 7;

// A value of DynamoDB has a map of values, unlike the structures which only have a list of themselves.
const hasMapOfItself = memoize()(pipe(values, some(eq(get(2), SELF))));

// AWS may add a type to the values of DynamoDB: as in the AWS SDK, it is kept as it is.
const unknownFields = switchCase(
  pipe(get("shape"), hasMapOfItself),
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

const convertList = (context) =>
  switchCase(
    not(Array.isArray),
    expectedList(context.path),
    map((...[value, index]) =>
      pipe(
        context,
        assign({
          shape: get("shape.0"),
          path: pipe(get("path"), (path) => join(path)(index + 1)),
        }),
        convert,
        applyTo(value),
      ),
    ),
  );

const convertMap = (context) =>
  pipe(
    filter(context.direction.isKept),
    map((value) =>
      pipe(context, set("shape", context.shape[2]), convert, applyTo(value)),
    ),
  );

const convertStructure = (context) => (input) =>
  pipe(
    context,
    get("shape"),
    Object.entries,
    map(field),
    map(context.direction.names),
    filter(({ from }) => input[from] != null),
    map(({ from, to, type }) =>
      pipe(
        context,
        assign({
          shape: () => type,
          path: pipe(get("path"), (path) => join(path)(from)),
          parents: () => [context.shape, ...context.parents],
        }),
        convert,
        applyTo(input[from]),
        (value) => [to, value],
      ),
    ),
    Object.fromEntries,
    (known) => ({
      ...known,
      ...unknownFields({
        direction: context.direction,
        shape: context.shape,
        input,
      }),
    }),
  );

// Converts a value, field by field. The fields without a value are left out.
// parents: the structures which contain the value, the closest one first
const convertShape = (context) =>
  switchCase(
    missing,
    context.direction.whenMissing(context.path),
    () => isList(context.shape),
    convertList(context),
    () => Array.isArray(context.shape),
    convertMap(context),
    () => isPlainObject(context.shape),
    convertStructure(context),
    () => pipe(context, get("shape"), eq(3)),
    context.direction.seconds(context.path),
    () => pipe(context, get("shape"), eq(5)),
    context.direction.dateTime(context.path),
    () => pipe(context, get("shape"), eq(4)),
    context.direction.binary(context.path),
    () => pipe(context, get("shape"), eq(1)),
    context.direction.number,
    () => pipe(context, get("shape"), eq("json")),
    context.direction.json,
    identity,
  );

const convert = pipe(
  assign({ path: get("path", ""), parents: get("parents", []) }),
  when(
    pipe(get("shape"), and(Number.isInteger, lte(SELF))),
    assign({
      shape: ({ shape, parents }) => parents[shape - SELF],
      parents: ({ shape, parents }) => parents.slice(shape - SELF + 1),
    }),
  ),
  convertShape,
);

export const encode = ({ shape, input }) =>
  pipe(input, convert({ direction: encoding, shape }), JSON.stringify);

// com.amazonaws.account#AccessDeniedException:http://... => AccessDeniedException
const toCode = pipe(
  String,
  callProp("split", /[,:]/),
  first,
  callProp("split", "#"),
  last,
);

const isCode = pipe(first, callProp("toLowerCase"), eq("code"));

const inHeader = ({ response }) => response.headers.get("x-amzn-errortype");

const inCode = pipe(get("content"), Object.entries, find(isCode), get("1"));

const inType = get("content.__type");

// The first one which is in the answer, as in the AWS SDK: the protocols have another order.
const errorName = (sources) =>
  pipe(all(sources), find(Boolean), unless(isEmpty, toCode));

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

const failed = ({ response, content, metadata, errorShapes, name, details }) =>
  serviceError({
    message: content.message ?? content.Message,
    name,
    details: {
      ...pipe(content, omit(["message", "Message"])),
      ...convertedDetails({ errorShapes, name, response, content }),
      ...details,
    },
    metadata,
  });

// "AWS.SimpleQueueService.NonExistentQueue;Sender", the error of the older protocol of SQS
const queryError = pipe(
  ({ response }) => response.headers.get("x-amzn-query-error"),
  unless(
    isEmpty,
    pipe(callProp("split", ";"), ([Code, Type]) => ({ Code, Type })),
  ),
);

const addQueryCode = assign({
  content: ({ content, query }) => ({ ...content, ...query }),
});

// As in the AWS SDK, all the fields are also in Error, and only its message without this header.
const repeatedFields = switchCase(
  get("query"),
  pipe(
    get("content"),
    assign({ Message: ({ message, Message }) => message ?? Message }),
    omit(["__type", "message"]),
  ),
  pipe(get("content"), pick(["Message"])),
);

const queryDetails = pipe(
  all({ Error: repeatedFields, RequestId: get("metadata.requestId") }),
  filter(Boolean),
);

// The errors of SQS have the names of the model, and the codes of the older protocol.
const failedWithQuery = pipe(
  assign({ query: queryError }),
  addQueryCode,
  assign({
    name: pipe(
      all({
        code: errorName([inCode, inHeader, inType]),
        errors: get("errors"),
      }),
      ({ code, errors }) => pipe(errors, get([code], code)),
    ),
    details: queryDetails,
  }),
  failed,
);

// The text of a structure, empty when it has no field
export const decode = ({ shape, text }) =>
  pipe(text, parse, convert({ direction: decoding, shape }));

// An operation without output answers nothing.
const parse = switchCase(isEmpty, () => ({}), JSON.parse);

// A proxy may answer null, which has no field.
const toContent = when(isEmpty, () => ({}));

const readAs =
  (fail) =>
  ({ output: shape, errorShapes, errors }) =>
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
        errors,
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
        fail,
      ),
    );

const failAs = (sources) => pipe(assign({ name: errorName(sources) }), failed);

// The REST-JSON protocol
export const read = readAs(failAs([inHeader, inCode, inType]));

const readEvents = (config) =>
  pipe(
    all([
      (response) =>
        readEventStream({ output: config, response, parse: decode }),
      metadataOf,
    ]),
    ([events, $metadata]) => ({ ...events, $metadata }),
  );

const readAnswer = switchCase(
  get("queryCompatible"),
  readAs(failedWithQuery),
  readAs(failAs([inType, inCode, inHeader])),
);

// The AWS JSON protocol: one shape, or a stream of events
export const readRpc = (config) =>
  switchCase(
    and(get("ok"), () => config.events),
    readEvents(config),
    readAnswer(config),
  );
