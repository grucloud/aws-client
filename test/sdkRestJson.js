import { sharedActions, compareShared } from "./compatibility.js";
import assert from "node:assert/strict";
import { Readable } from "node:stream";
import {
  all,
  assign,
  callProp,
  filterOut,
  forEach,
  get,
  identity,
  isPlainObject,
  map,
  objOf,
  omit,
  or,
  pipe,
  switchCase,
  tryCatch,
  when,
  match,
  replace,
  startsWith,
} from "riocuru";
import { field } from "../aws-client-core/query.js";
import { operationOf } from "../aws-client-core/schema.js";
import { sign } from "../aws-client-core/sign.js";
import { eventsReply, readEvents } from "./events.js";
import { config } from "./mock.js";
import { jsonOf, regions, sampleOf } from "./sdk.js";

const sample = sampleOf({});
const json = jsonOf({});

// Compare a REST-JSON client with the one of the AWS SDK, without network: both send
// the same input, and decode the same answer.

const LABEL = "arn:aws:lambda:eu-west-1:1:function:a b/é+(1)&'*~.txt";

const labelsOf = pipe(
  get("http.1"),
  callProp("matchAll", /\{(\w+)\+?\}/g),
  (matches) => [...matches],
  map(({ 1: name }) => [name, LABEL]),
  Object.fromEntries,
);

const payloadSample = switchCase(
  Array.isArray,
  ([key, type]) => ({ [key]: sample(type) }),
  () => ({}),
);

const mapSample = switchCase(
  Array.isArray,
  ([name]) => ({ [name]: { "a b": ["é", "&"], other: ["1"] } }),
  Boolean,
  (name) => ({ [name]: { "a b": "é&", other: "1" } }),
  () => ({}),
);

const inputOf = pipe(
  all([
    labelsOf,
    pipe(get("input.query", {}), sample),
    pipe(get("input.headers", {}), sample),
    pipe(get("input.body", {}), sample),
    pipe(get("input.payload"), payloadSample),
    pipe(get("input.queryMap"), mapSample),
  ]),
  map(Object.entries),
  callProp("flat"),
  Object.fromEntries,
);

const bodyOfEvent = switchCase(
  Array.isArray,
  "text é",
  pipe(json, JSON.stringify),
);

const replyOf = switchCase(
  get("output.events"),
  eventsReply(bodyOfEvent),
  pipe(get("output.payload.1"), isPlainObject),
  pipe(get("output.payload.1"), json, JSON.stringify),
  get("output.payload"),
  '{"b":1}',
  pipe(get("output.body", {}), json, JSON.stringify),
);

const HEADER_VALUES = [
  "text",
  "7",
  "true",
  "1767323045",
  "AQL/",
  "2026-01-02T03:04:05.678Z",
  "Fri, 02 Jan 2026 03:04:05 GMT",
];

const headersOf = pipe(
  get("output.headers", {}),
  Object.entries,
  map(field),
  map(({ name, type }) => [name.toLowerCase(), HEADER_VALUES[type] ?? "text"]),
  Object.fromEntries,
);

const isIgnored = ([name]) =>
  /^(x-amz-(date|content-sha256|user-agent)|content-length|amz-sdk-.*|user-agent|host|authorization)$/.test(
    name,
  );

const scope = pipe(
  get("headers.authorization", ""),
  match(/Credential=TEST\/\d+\/([^,]+)/),
  get(1),
);

const UUID = /[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/;

const bodyOf = pipe(
  ({ body }) => Buffer.from(body ?? "").toString("latin1"),
  // The idempotency tokens are random.
  replace(UUID, "UUID"),
  when(startsWith("{"), JSON.parse),
);

const queryOf = pipe(get("query"), map(map(replace(UUID, "UUID"))));

const summary = all({
  host: get("host"),
  method: get("method"),
  path: get("path"),
  query: queryOf,
  scope,
  headers: pipe(
    get("headers"),
    Object.entries,
    filterOut(isIgnored),
    Object.fromEntries,
  ),
  body: bodyOf,
});

const toParameters = ({ searchParams }) =>
  pipe(
    [...searchParams.keys()],
    map((name) => [name, searchParams.getAll(name)]),
    Object.fromEntries,
  );

const toList = (value) => [value].flat();

const ours = ({ client, region, action, input, keep, reply, ...response }) =>
  client({
    ...config,
    region,
    fetch: (...[url, options]) =>
      pipe(
        url,
        all({
          host: get("host"),
          path: get("pathname"),
          query: toParameters,
        }),
        (request) => ({ ...options, ...request }),
        keep,
        () => new Response(reply, response),
      ),
  })(action, input);

const sdkResponse = ({ reply, headers, status }) => ({
  response: {
    statusCode: status,
    headers,
    body: Readable.from([Buffer.from(reply)]),
  },
});

const theirs = ({ Client, Command, region, input, keep, ...reply }) =>
  new Client({
    ...config,
    region,
    maxAttempts: 1,
    requestHandler: {
      handle: ({ hostname, query, ...request }) =>
        pipe(
          query,
          map(toList),
          (query) => ({ ...request, host: hostname, query }),
          keep,
          () => reply,
          sdkResponse,
        ),
    },
  }).send(new Command(input));

const errorOf = pipe(
  all({
    name: get("name"),
    message: get("message"),
    Type: get("Type"),
    retryAfterSeconds: get("retryAfterSeconds"),
    status: get("$metadata.httpStatusCode"),
  }),
  objOf("error"),
);

// The AWS SDK has its own class of bytes.
const toPlain = switchCase(
  get("transformToByteArray"),
  pipe(callProp("transformToByteArray"), (bytes) => new Uint8Array(bytes)),
  get("deserializeJSON"),
  all({
    text: callProp("toString"),
    json: callProp("toJSON"),
    parsed: callProp("deserializeJSON"),
  }),
  (value) => value instanceof Uint8Array,
  (bytes) => Uint8Array.from(bytes),
  Array.isArray,
  map((item) => toPlain(item)),
  isPlainObject,
  map((value) => toPlain(value)),
  identity,
);

const run =
  (send) =>
  ({ requests = [], ...options }) =>
    pipe(
      { ...options, keep: (request) => requests.push(request) },
      tryCatch(
        pipe(send, omit(["$metadata"]), map(toPlain), map(readEvents)),
        errorOf,
      ),
      (output) => ({ output, request: summary(requests[0]) }),
    );

const compare = ({ sdk, name, action, operation, ...options }) =>
  pipe(
    operation,
    all({ input: inputOf, reply: replyOf, headers: headersOf }),
    (sample) => ({
      region: config.region,
      status: 200,
      ...sample,
      action,
      Client: sdk[name],
      Command: sdk[action + "Command"],
      ...options,
    }),
    all([run(ours), run(theirs)]),
    ([actual, expected]) => assert.deepEqual(actual, expected, action),
  );

const operationsOf = (sdk) => (model) =>
  pipe(
    model,
    get("operations"),
    sharedActions(sdk),
    map((action) => ({ action, operation: operationOf(model)(action) })),
  );

const compareItem = (options) => (item) =>
  compareShared({
    ...item,
    sdk: options.sdk,
    compare: pipe((operation) => ({ ...options, ...item, operation }), compare),
  });

// Every operation, with all the fields of its input and of its output
export const compareOperations = ({ model, ...options }) =>
  pipe(model, operationsOf(options.sdk), forEach(compareItem(options)));

// The full answers are in compareOperations: here, they are empty.
const emptyReplyOf = switchCase(
  or(get("output.events"), get("output.payload")),
  replyOf,
  "{}",
);

// Every operation, with only the fields of its path
export const compareEmpty = ({ model, ...options }) =>
  pipe(
    model,
    operationsOf(options.sdk),
    map(
      assign({
        input: pipe(get("operation"), labelsOf),
        reply: pipe(get("operation"), emptyReplyOf),
      }),
    ),
    forEach(compareItem(options)),
  );

// One operation, for an error of AWS or for another region
export const compareOne =
  ({ model, action, ...options }) =>
  (region = config.region) =>
    compare({
      ...options,
      action,
      region,
      operation: operationOf(model)(action),
    });

// The endpoint and the signature scope, in every partition
export const compareRegions = (options) =>
  pipe(regions, forEach(compareOne(options)));

const signingDate = new Date("2026-01-02T03:04:05Z");

const signWithSdk = ({ Client, service, path, query }) =>
  pipe(
    config,
    (config) => new Client(config),
    get("config"),
    callProp("signer"),
    callProp(
      "sign",
      {
        method: "GET",
        protocol: "https:",
        hostname: "host",
        path,
        query,
        headers: { host: "host" },
      },
      { signingDate, signingRegion: config.region, signingService: service },
    ),
    get("headers"),
  );

const signWithOurs =
  ({ service, path, search }) =>
  (headers) =>
    sign({
      ...config,
      method: "GET",
      service,
      url: new URL(path + search, "https://host"),
      headers,
      date: signingDate,
    });

// The signature of the AWS SDK, for the same request. search: the query as text
export const compareSignature = (options) =>
  pipe(
    options,
    signWithSdk,
    all([
      get("authorization"),
      pipe(
        omit(["authorization"]),
        signWithOurs(options),
        get("authorization"),
      ),
    ]),
    ([expected, actual]) => assert.equal(actual, expected),
  );
