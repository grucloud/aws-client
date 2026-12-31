import { sharedActions, compareShared } from "./compatibility.js";
import { operationOf } from "../aws-client-core/schema.js";
import assert from "node:assert/strict";
import { hash } from "node:crypto";
import { crc32 } from "node:zlib";
import { Readable } from "node:stream";
import {
  all,
  and,
  assign,
  callProp,
  eq,
  filterOut,
  first,
  forEach,
  get,
  identity,
  includes,
  isPlainObject,
  last,
  map,
  not,
  or,
  pipe,
  pluck,
  set,
  size,
  some,
  switchCase,
  unless,
  when,
  join,
  match,
  replaceAll,
  startsWith,
  toLowerCase,
} from "riocuru";
import { field } from "../aws-client-core/query.js";
import { parseXml } from "../aws-client-core/parseXml.js";
import { eventsReply, readEvents } from "./events.js";
import { config } from "./mock.js";
import { regions } from "./sdk.js";

// Compare a REST-XML client with the one of the AWS SDK, without network: both send
// the same input, and decode the same answer.

const date = new Date("2026-01-02T03:04:05.000Z");

const BUCKET = "my-bucket";
const KEY = "a b/é+(1)&'*~.txt";

const values = [
  "s +&é<",
  7,
  true,
  undefined,
  Uint8Array.of(1, 2, 255),
  date,
  date,
];

const plain = [
  "s +&<",
  "7",
  "true",
  undefined,
  undefined,
  "2026-01-02T03:04:05.000Z",
  "Fri, 02 Jan 2026 03:04:05 GMT",
];

const fields = pipe(Object.entries, map(field));

const structure = pipe(
  fields,
  map(({ key, type }) => [key, sample(type)]),
  Object.fromEntries,
);

const sample = switchCase(
  Array.isArray,
  ([type]) => [sample(type), sample(type)],
  isPlainObject,
  structure,
  (type) => pipe(values, get([type])),
);

const LABEL = "a b/é+(1)&'*~.txt";

// The fields of the path, besides the ones of S3
const labelsOf = pipe(
  callProp("matchAll", /\{(\w+)\+?\}/g),
  (matches) => [...matches],
  pluck("1"),
  filterOut(or(eq("Bucket"), eq("Key"))),
  map((name) => [name, LABEL]),
);

const has = (label) => pipe(get("http.1"), includes(label));

const payloadSample = switchCase(
  not(Array.isArray),
  () => [],
  ([key, type]) => [[key, sample(type)]],
);

// The client computes a checksum, unless the input has one.
const isChecksum = ([name]) =>
  /^(Checksum(?!Algorithm|Mode|Type)|ContentMD5$)/.test(name);

const withChecksums = (algorithm) =>
  pipe(
    filterOut(and(() => algorithm, isChecksum)),
    Object.fromEntries,
    when(
      get("ChecksumAlgorithm"),
      assign({ ChecksumAlgorithm: () => algorithm ?? "SHA256" }),
    ),
    when(get("ChecksumMode"), set("ChecksumMode", "ENABLED")),
  );

const inputOf = pipe(
  all([
    switchCase(
      has("{Bucket}"),
      () => [["Bucket", BUCKET]],
      () => [],
    ),
    switchCase(
      has("{Key+}"),
      () => [["Key", KEY]],
      () => [],
    ),
    pipe(get("http.1"), labelsOf),
    pipe(get("input.query", {}), structure, Object.entries),
    pipe(get("input.headers", {}), structure, Object.entries),
    switchCase(
      get("input.prefix"),
      ({ input }) => [[input.prefix[0], { Key1: "v 1" }]],
      () => [],
    ),
    pipe(get("input.payload"), payloadSample),
    pipe(get("input.body", {}), structure, Object.entries),
  ]),
  callProp("flat"),
);

const tag =
  (name, attributes = "") =>
  (content) =>
    `<${name}${attributes}>${content}</${name}>`;

const escape = pipe(
  replaceAll("&", "&amp;"),
  replaceAll("<", "&lt;"),
);

const isAttribute = pipe(get("name"), startsWith("@"));

const XSI =
  ' xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:type="Group"';

const attributesOf = switchCase(some(isAttribute), XSI, "");

const xmlStructure = ({ name, type }) =>
  pipe(
    type,
    fields,
    all({
      attributes: attributesOf,
      content: pipe(
        filterOut(isAttribute),
        map((item) => xml(item)),
        join(""),
      ),
    }),
    ({ attributes, content }) => tag(name, attributes)(content),
  );

// The XML of a shape, with all its fields
const xml = switchCase(
  pipe(get("type"), isPlainObject),
  xmlStructure,
  get("type.1"),
  ({ name, type: [type, element] }) =>
    pipe({ name: element, type }, xml, callProp("repeat", 2), tag(name)),
  pipe(get("type"), Array.isArray),
  ({ name, type: [type] }) => pipe({ name, type }, xml, callProp("repeat", 2)),
  ({ name, type }) => pipe(plain, get([type]), escape, tag(name)),
);

const NAMESPACE = ' xmlns="http://s3.amazonaws.com/doc/2006-03-01/"';

const location = tag("LocationConstraint", NAMESPACE)("eu-west-1");

// Records has bytes, Stats has one field which is the root element.
const bodyOfEvent = switchCase(
  eq(get("1"), 4),
  "text é",
  pipe((shape) => ({ name: "Event", type: shape[1] ?? shape }), xml),
);

const CONTENT = "the content";

const replyOf = switchCase(
  get("output.events"),
  eventsReply(bodyOfEvent),
  get("unwrapped"),
  () => location,
  or(eq(get("output.payload.1"), 0), eq(get("output.payload.1"), 4)),
  CONTENT,
  get("output.payload"),
  pipe(get("output.payload"), all({ name: last, type: get(1) }), xml),
  get("output.body"),
  pipe(all({ name: () => "Result", type: get("output.body") }), xml),
  "",
);

const headerText = switchCase(
  eq(get("name"), "Expires"),
  plain[6],
  ({ type }) => pipe(plain, get([type])),
);

const prefixHeaders = switchCase(
  Boolean,
  ([, prefix]) => [[prefix + "key1", "v 1"]],
  () => [],
);

const replyHeaders = pipe(
  get("output"),
  all([
    pipe(
      get("headers", {}),
      fields,
      map(all([pipe(get("name"), toLowerCase), headerText])),
    ),
    pipe(get("prefix"), prefixHeaders),
  ]),
  callProp("flat"),
  Object.fromEntries,
  // The checksum which is verified first: the other ones are not the ones of the content.
  when(
    get(["x-amz-checksum-sha256"]),
    assign({ "x-amz-checksum-sha256": () => pipe(CONTENT, digest("sha256")) }),
  ),
);

const isIgnored = ([name]) =>
  /^(x-amz-(date|content-sha256|user-agent)|content-length|amz-sdk-.*|user-agent|host|authorization)$/.test(
    name,
  );

const digest = (algorithm) => (body) => hash(algorithm, body, "base64");

const toBytes = (number) =>
  Uint8Array.of(...[24, 16, 8, 0].map((shift) => number >>> shift));

const DIGESTS = {
  "content-md5": digest("md5"),
  "x-amz-checksum-sha1": digest("sha1"),
  "x-amz-checksum-sha256": digest("sha256"),
  "x-amz-checksum-crc32": pipe(crc32, toBytes, callProp("toBase64")),
};

// The elements of the two bodies are not in the same order: each checksum is the one of its body.
const hideChecksum = (body = "") =>
  when(
    eq(get(1), ([name]) => DIGESTS[name]?.(body)),
    ([name]) => [name, "the one of the body"],
  );

const headersOf = ({ headers, body }) =>
  pipe(
    headers,
    Object.entries,
    map(([name, value]) => [name.toLowerCase(), String(value)]),
    filterOut(isIgnored),
    map(hideChecksum(body)),
    map(([name, value]) => [name, value.replace(".000Z", "Z")]),
    Object.fromEntries,
  );

const scope = pipe(
  get("headers.authorization", ""),
  match(/Credential=TEST\/\d+\/([^,]+)/),
  get(1),
);

const byName = (...[a, b]) => a.name.localeCompare(b.name);

// The SDK writes the required elements first, and the dates without milliseconds.
const sorted = ({ name, attributes, text, children }) => ({
  name,
  attributes: { ...attributes },
  text: text.replace(".000Z", "Z"),
  children: pipe(
    children,
    map((child) => sorted(child)),
    callProp("sort", byName),
  ),
});

const bodyOf = pipe(
  ({ body }) => Buffer.from(body ?? "").toString("latin1"),
  when(startsWith("<"), pipe(parseXml, sorted)),
);

const summary = ({ request, output }) =>
  pipe(
    request,
    all({
      host: get("host"),
      method: get("method"),
      path: get("path"),
      query: get("query"),
      scope,
      headers: headersOf,
      body: bodyOf,
    }),
    assign({ output: () => output }),
  );

const queryOf = (params) =>
  pipe(
    params,
    (p) => [...new Set(p.keys())],
    map((name) => [
      name,
      pipe(params, callProp("getAll", name), when(pipe(size, eq(1)), first)),
    ]),
    Object.fromEntries,
  );

const requestOf = all({
  host: get("host"),
  path: get("pathname"),
  query: pipe(get("searchParams"), queryOf),
});

// A response without content cannot have an empty text.
const toResponse = ({ reply, headers }) =>
  pipe(reply, unless(Boolean, null), (body) => new Response(body, { headers }));

const ours = ({ client, region, action, input, mode, keep, ...reply }) =>
  client({
    ...config,
    requestChecksumCalculation: mode,
    region,
    fetch: (...[url, options]) =>
      pipe(
        url,
        requestOf,
        (request) => ({ ...options, ...request }),
        keep,
        () => reply,
        toResponse,
      ),
  })(action, input);

const sdkResponse = ({ reply, headers }) => ({
  response: {
    statusCode: 200,
    headers,
    body: Readable.from([Buffer.from(reply)]),
  },
});

const theirs = ({ Client, Command, region, input, mode, keep, ...reply }) =>
  new Client({
    ...config,
    region,
    requestChecksumCalculation: mode,
    requestHandler: {
      handle: ({ hostname, ...request }) =>
        pipe({ ...request, host: hostname }, keep, () => reply, sdkResponse),
    },
  }).send(new Command(input));

const readStream = switchCase(
  get("transformToByteArray"),
  pipe(callProp("transformToByteArray"), (bytes) => new Uint8Array(bytes)),
  (value) => value instanceof Uint8Array,
  // Without the method transformToString
  (bytes) => Uint8Array.from(bytes),
  identity,
);

// Ours keeps the text of Expires, as ExpiresString.
const readOutput = pipe(
  ({ $metadata, ExpiresString, ...output }) => ({
    ...output,
    ...(ExpiresString && { Expires: ExpiresString }),
  }),
  map(readStream),
  map(readEvents),
);

const run = ({ send, requests = [], ...options }) =>
  pipe(
    { ...options, keep: (request) => requests.push(request) },
    send,
    readOutput,
    (output) => ({ output, request: requests[0] }),
    summary,
  );

// algorithm: the checksum to compute, instead of the ones of the input
const compare = ({
  sdk,
  name,
  action,
  operation,
  algorithm,
  fixInput = identity,
  ...options
}) =>
  pipe(
    [ours, theirs],
    map((send) =>
      run({
        ...options,
        send,
        action,
        input: pipe(operation, inputOf, withChecksums(algorithm), fixInput),
        reply: replyOf(operation),
        headers: replyHeaders(operation),
        Client: sdk[name],
        Command: sdk[action + "Command"],
      }),
    ),
    ([actual, expected]) => assert.deepEqual(actual, expected, action),
  );

// Every operation, with all the fields of its input and of its output
export const compareOperations = ({
  model,
  mode = "WHEN_REQUIRED",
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
          (common) => ({
            ...options,
            mode,
            region: config.region,
            action,
            operation: common,
          }),
          compare,
        ),
      }),
    ),
  );

// The endpoint and the signature scope, in every partition
export const compareRegions = ({ model, action, ...options }) =>
  pipe(
    regions,
    forEach((region) =>
      compare({
        ...options,
        region,
        action,
        operation: operationOf(model)(action),
      }),
    ),
  );
