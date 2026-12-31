import { sharedActions, compareShared } from "./compatibility.js";
import { operationOf } from "../aws-client-core/schema.js";
import assert from "node:assert/strict";
import { Readable } from "node:stream";
import {
  pipe,
  get,
  identity,
  map,
  keys,
  all,
  assign,
  forEach,
  isEmpty,
  isPlainObject,
  switchCase,
  tap,
  unless,
  eq,
  size,
  omit,
  callProp,
  join as joinWith,
  filter,
  flatMap,
  tryCatch,
  pick,
  and,
  not,
  objOf,
  or,
  match,
} from "riocuru";
import { field, isList as list } from "../aws-client-core/query.js";
import { eventsReply, readEvents } from "./events.js";
import { config } from "./mock.js";

// Compare a client with the one of the AWS SDK, without network: both send the
// same input, and decode the same answer.

const date = new Date("2026-01-02T03:04:05.678Z");

// 7 is the structure which contains the field, a value of DynamoDB.
const scalars = [
  "s +&é<",
  7,
  true,
  date,
  Uint8Array.of(1, 2, 255),
  date,
  undefined,
  { S: "leaf" },
  {}, // 8 refers to the parent structure. Stop recursive lists with an empty object.
];

const structure = (value) =>
  pipe(
    Object.entries,
    map(field),
    map(({ key, type }) => [key, value(type)]),
    Object.fromEntries,
  );

// An input with all the fields of a shape
const sampleWith = (values) =>
  switchCase(
    list,
    ([type]) => [sampleWith(values)(type), sampleWith(values)(type)],
    Array.isArray,
    ([, , type]) => ({
      k1: sampleWith(values)(type),
      k2: sampleWith(values)(type),
    }),
    isPlainObject,
    structure((type) => sampleWith(values)(type)),
    (type) => pipe(values, get([type])),
  );

export const sampleOf = (leaf) => sampleWith(scalars.with(7, leaf));

export const sample = sampleOf({ S: "leaf" });

const texts = [
  "s +&amp;é&lt;",
  "7",
  "true",
  "2026-01-02T03:04:05.678Z",
  "AQL/",
];

const tag = (name) => (content) => `<${name}>${content}</${name}>`;

const join = joinWith("");

// The XML of a shape, with all its fields. The elements of a list are called
// item in EC2 and member elsewhere, except the ones in names, by parent and field.
const xml = (options) =>
  switchCase(
    list,
    ([type, name = options.element]) =>
      pipe(
        type,
        xml({ ...options, element: options.member }),
        tag(name),
        callProp("repeat", 2),
      ),
    Array.isArray,
    ([key, value, type]) =>
      pipe(
        type,
        xml(options),
        tag(value),
        (content) => tag(key)("k1") + content,
        tag("entry"),
      ),
    isPlainObject,
    pipe(
      Object.entries,
      map(field),
      map(({ key, name, type }) =>
        pipe(
          type,
          xml({
            ...options,
            parent: key,
            element:
              options.names[options.parent + "." + key] ?? options.member,
          }),
          tag(name),
        ),
      ),
      join,
    ),
    (type) => pipe(texts, get([type])),
  );

// The JSON of a shape, with all its fields
const jsonValues = [
  "s +&é<",
  7,
  true,
  date.getTime() / 1000,
  "AQL/",
  date.toISOString(),
  undefined,
  { S: "leaf" },
  {}, // 8 refers to the parent structure. Stop recursive lists with an empty object.
];

const jsonWith = (values) =>
  switchCase(
    eq("json"),
    '{"matched":true}',
    list,
    ([type]) => [jsonWith(values)(type), jsonWith(values)(type)],
    Array.isArray,
    ([, , type]) => ({
      k1: jsonWith(values)(type),
      k2: jsonWith(values)(type),
    }),
    isPlainObject,
    pipe(
      Object.entries,
      map(field),
      map(({ name, type }) => [name, jsonWith(values)(type)]),
      Object.fromEntries,
    ),
    (type) => pipe(values, get([type])),
  );

export const jsonOf = (leaf) => jsonWith(jsonValues.with(7, leaf));

export const json = jsonOf({ S: "leaf" });

const xmlAnswer = ({ action, output, ec2Query, names = {} }) =>
  pipe(
    output,
    switchCase(
      () => ec2Query,
      xml({ member: "item", names }),
      pipe(xml({ member: "member", names }), tag(action + "Result")),
    ),
    tag(action + "Response"),
  );

const bodyOfEvent = pipe((shape) => json(shape), JSON.stringify);

// Only the operations of the REST-JSON protocol have a path.
const answer = switchCase(
  get("path.events"),
  pipe(get("path"), objOf("output"), eventsReply(bodyOfEvent)),
  or(get("path"), get("isJson")),
  ({ output, encode = json }) => pipe(output, encode, JSON.stringify),
  xmlAnswer,
);

// The region and the service of the signature, undefined without signature
const scope = pipe(
  get("headers.authorization", ""),
  match(/Credential=TEST\/\d+\/([^,]+)/),
  get(1),
);

const isJson = pipe(get("headers.content-type"), (type) =>
  /^application\/(x-amz-)?json/.test(type),
);

const parameters = switchCase(
  isJson,
  pipe(get("body"), JSON.parse),
  pipe(get("body"), (body) => new URLSearchParams(body), Object.fromEntries),
);

const summary = ({ request, output }) =>
  pipe(
    request,
    all({
      host: get("host"),
      path: get("path"),
      target: get(["headers", "x-amz-target"]),
      // Account has no header without parameters in the AWS SDK.
      type: switchCase(
        get(["headers", "x-amz-target"]),
        get("headers.content-type"),
        undefined,
      ),
      scope,
      parameters,
    }),
    assign({ output: () => pipe(output, omit(["$metadata"])) }),
  );

const ours = ({
  client,
  region,
  action,
  input,
  reply,
  status,
  headers,
  keep,
  settings,
}) =>
  client({
    ...config,
    ...settings,
    maxAttempts: 1,
    region,
    fetch: (...[{ host, pathname }, options]) =>
      pipe(
        { host, path: pathname, ...options },
        keep,
        () => new Response(reply, { status, headers }),
      ),
  })(action, input);

const sdkResponse = ({ reply, status = 200, headers = {} }) => ({
  response: {
    statusCode: status,
    headers,
    body: Readable.from([Buffer.from(reply)]),
  },
});

const theirs = ({
  Client,
  Command,
  region,
  input,
  reply,
  status,
  headers: answered,
  keep,
  settings,
}) =>
  new Client({
    ...config,
    ...settings,
    maxAttempts: 1,
    region,
    requestHandler: {
      handle: ({ hostname, path, headers, body }) =>
        pipe(
          { host: hostname, path, headers, body },
          keep,
          () => ({ reply, status, headers: answered }),
          sdkResponse,
        ),
    },
  }).send(new Command(input));

const toPlain = switchCase(
  get("deserializeJSON"),
  all({
    text: callProp("toString"),
    json: callProp("toJSON"),
    parsed: callProp("deserializeJSON"),
  }),
  Array.isArray,
  map((item) => toPlain(item)),
  isPlainObject,
  map((value) => toPlain(value)),
  identity,
);

// Runs an operation, and keeps the request given to the transport.
const run = ({ send, requests = [], normalize = identity, ...options }) =>
  pipe(
    { ...options, keep: (request) => requests.push(request) },
    send,
    map(pipe(readEvents, toPlain)),
    normalize,
    (output) => ({ output, request: requests[0] }),
    summary,
  );

const compare = ({ sdk, name, action, ...options }) =>
  pipe(
    [ours, theirs],
    map((send) =>
      run({
        ...options,
        send,
        action,
        Client: sdk[name],
        Command: sdk[action + "Command"],
      }),
    ),
    ([actual, expected]) => assert.deepEqual(actual, expected, action),
  );

// Every operation, with all the fields of its input and of its output
export const compareOperations = ({
  model,
  ec2Query,
  names = {},
  encode,
  sampleInput = sample,
  ...options
}) =>
  pipe(
    model,
    operationOf,
    (lookup) =>
      pipe(
        model,
        get("operations"),
        sharedActions(options.sdk),
        map((action) => [action, lookup(action)]),
      ),
    forEach(([action, operation]) =>
      compareShared({
        sdk: options.sdk,
        action,
        operation,
        compare: pipe(
          ([input, output, path]) => ({
            ...options,
            region: config.region,
            action,
            input: sampleInput(input),
            reply: answer({
              encode,
              action,
              output,
              path,
              isJson: model.protocol,
              ec2Query,
              names: names[action],
            }),
          }),
          compare,
        ),
      }),
    ),
  );

export const regions = [
  "us-east-1",
  "eu-west-1",
  "cn-north-1",
  "cn-northwest-1",
  "us-gov-west-1",
  "us-gov-east-1",
  "eusc-de-east-1",
  "us-iso-east-1",
  "us-iso-west-1",
  "us-isob-east-1",
  "eu-isoe-west-1",
  "us-isof-south-1",
  "us-isof-east-1",
];

// The endpoint and the signature scope, in every partition
export const compareRegions = ({
  action,
  path,
  isJson,
  ec2Query,
  ...options
}) =>
  pipe(
    regions,
    forEach((region) =>
      compare({
        ...options,
        region,
        action,
        input: {},
        reply: answer({ action, output: {}, path, isJson, ec2Query }),
      }),
    ),
  );

const inHeader = (code) => ({
  headers: { "x-amzn-errortype": code },
  reply: JSON.stringify({ message: "reason", Detail: "more" }),
});

const inBody = (content) => ({
  reply: JSON.stringify({ Message: "reason", Detail: "more", ...content }),
});

const inXml = (fields) => (code) =>
  pipe(
    { Code: code, Message: "reason", ...fields },
    Object.entries,
    map(([name, value]) => tag(name)(value)),
    join,
    tag("Error"),
  );

const toReply = (reply) => [{ reply }];

// The answers which give a code, by protocol
const FAILURES = {
  // This client also keeps the fields which are not in the model.
  query: pipe(inXml({ Type: "Sender" }), tag("ErrorResponse"), toReply),
  ec2: pipe(inXml({ Detail: "more" }), tag("Errors"), tag("Response"), toReply),
  restXml: pipe(inXml({ Detail: "more", RequestId: "id" }), toReply),
  json: (code) => [
    inHeader(code),
    inHeader(code + ":http://internal.amazon.com/coral/"),
    inBody({ __type: "com.amazonaws.test#" + code }),
    inBody({ code }),
  ],
};

const describeError = (error) =>
  pipe(
    error,
    all({
      name: get("name"),
      message: get("message"),
      requestId: get("$metadata.requestId"),
      type: get("constructor.name"),
    }),
    (described) => ({ ...error, ...described }),
  );

// The functions, such as sns, have no class of errors.
const comparable = (isV3) =>
  pipe(
    omit(["$metadata"]),
    unless(() => isV3, omit(["$fault", "$retryable", "type"])),
    // Without the fields which are undefined
    JSON.stringify,
    JSON.parse,
  );

const errorOf = ({ isV3, ...options }) =>
  pipe(
    (send) => ({ ...options, send }),
    tryCatch(
      pipe(run, () => ({})),
      describeError,
    ),
    comparable(isV3),
  );

const compareError =
  ({ sdk, v3, name, action, format, input = {}, ...options }) =>
  (code) =>
    pipe(
      code,
      FAILURES[format],
      map((failure) => ({
        ...options,
        ...failure,
        action,
        isV3: v3,
        region: config.region,
        input,
        status: 400,
        Client: sdk[name],
        Command: sdk[action + "Command"],
      })),
      forEach((options) =>
        pipe(
          [ours, theirs],
          map(errorOf(options)),
          tap(([{ name }]) => assert.ok(name)),
          ([actual, expected]) => assert.deepEqual(actual, expected, code),
        ),
      ),
    );

const isException = and(
  ([, value]) => value?.prototype instanceof Error,
  // The base class of the errors of a service
  not(([name]) => name.endsWith("ServiceException")),
);

// EC2 has no class of errors.
const checkFound = (format) =>
  pipe(isEmpty, (isNothing) => assert.equal(isNothing, format in NO_CLASS));

const NO_CLASS = { ec2: true };

// The names, the messages, the fields and the classes of the errors: the codes of the model, and
// the ones derived from every error class of the AWS SDK, to find a code missing from the model.
// format: "query", "ec2", "json" or "restXml"
export const compareErrors = ({
  model = {},
  sdk,
  format = "query",
  ...options
}) =>
  pipe(
    sdk,
    Object.entries,
    filter(isException),
    tap(checkFound(format)),
    flatMap(([name]) => [name, name.replace(/Exception$/, "")]),
    (names) => [...keys(model.errors), ...names, "NotInTheModel"],
    forEach(compareError({ sdk, format, ...options })),
  );
