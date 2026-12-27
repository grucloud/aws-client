import assert from "node:assert/strict";
import { Readable } from "node:stream";
import {
  pipe,
  get,
  map,
  all,
  assign,
  forEach,
  isPlainObject,
  switchCase,
  eq,
  and,
  size,
  omit,
  callProp,
} from "riocuru";
import { field } from "../src/query.js";
import { config } from "./mock.js";

// Compare a client with the one of the AWS SDK, without network: both send the
// same input, and decode the same answer.

const date = new Date("2026-01-02T03:04:05.678Z");

const list = and(Array.isArray, eq(size, 1));

const scalars = ["s +&é<", 7, true, date, Uint8Array.of(1, 2, 255)];

const structure = (value) =>
  pipe(
    Object.entries,
    map(field),
    map(({ key, type }) => [key, value(type)]),
    Object.fromEntries,
  );

// An input with all the fields of a shape
const sample = switchCase(
  list,
  ([type]) => [sample(type), sample(type)],
  Array.isArray,
  ([, , type]) => ({ k1: sample(type), k2: sample(type) }),
  isPlainObject,
  structure((type) => sample(type)),
  (type) => pipe(scalars, get([type])),
);

const texts = [
  "s +&amp;é&lt;",
  "7",
  "true",
  "2026-01-02T03:04:05.678Z",
  "AQL/",
];

const tag = (name) => (content) => `<${name}>${content}</${name}>`;

const join = callProp("join", "");

// The XML of a shape, with all its fields. The elements of a list are called
// item in EC2 and member elsewhere, except the ones in names, by parent and field.
const xml = (options) =>
  switchCase(
    list,
    ([type]) =>
      pipe(
        type,
        xml({ ...options, element: options.member }),
        tag(options.element),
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

const answer = ({ action, output, ec2Query, names = {} }) =>
  pipe(
    output,
    switchCase(
      () => ec2Query,
      xml({ member: "item", names }),
      pipe(xml({ member: "member", names }), tag(action + "Result")),
    ),
    tag(action + "Response"),
  );

// The region and the service of the signature
const scope = pipe(
  get("headers.authorization", ""),
  callProp("match", /Credential=TEST\/\d+\/([^,]+)/),
  get(1),
);

const parameters = pipe(
  get("body"),
  (body) => new URLSearchParams(body),
  Object.fromEntries,
);

const summary = ({ request, output }) =>
  pipe(
    request,
    all({ host: get("host"), scope, parameters }),
    assign({ output: () => pipe(output, omit(["$metadata"])) }),
  );

const ours = ({ client, region, action, input, reply, keep }) =>
  client({
    ...config,
    region,
    fetch: (...[{ host }, options]) =>
      pipe({ host, ...options }, keep, () => new Response(reply)),
  })(action, input);

const sdkResponse = (reply) => ({
  response: {
    statusCode: 200,
    headers: {},
    body: Readable.from([Buffer.from(reply)]),
  },
});

const theirs = ({ Client, Command, region, input, reply, keep }) =>
  new Client({
    ...config,
    region,
    requestHandler: {
      handle: ({ hostname, headers, body }) =>
        pipe({ host: hostname, headers, body }, keep, () => sdkResponse(reply)),
    },
  }).send(new Command(input));

// Runs an operation, and keeps the request given to the transport.
const run =
  ({ requests = [], ...options }) =>
  (send) =>
    pipe(
      { ...options, keep: (request) => requests.push(request) },
      send,
      (output) => ({ output, request: requests[0] }),
      summary,
    );

const compare = ({ sdk, name, action, ignore, ...options }) =>
  pipe(
    [ours, theirs],
    map((send) =>
      run({
        ...options,
        action,
        Client: sdk[name],
        Command: sdk[action + "Command"],
      })(send),
    ),
    map(omit(ignore)),
    ([actual, expected]) => assert.deepEqual(actual, expected, action),
  );

// Every operation, with all the fields of its input and of its output. The SDK
// does not sign AssumeRoleWithSAML and AssumeRoleWithWebIdentity.
export const compareOperations = ({
  model,
  ec2Query,
  names = {},
  ...options
}) =>
  pipe(
    model,
    get("operations"),
    Object.entries,
    forEach(([action, [input, output]]) =>
      compare({
        ...options,
        region: config.region,
        action,
        input: sample(input),
        ignore: ["scope"],
        reply: answer({ action, output, ec2Query, names: names[action] }),
      }),
    ),
  );

const regions = [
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
export const compareRegions = ({ action, ec2Query, ...options }) =>
  pipe(
    regions,
    forEach((region) =>
      compare({
        ...options,
        region,
        action,
        input: {},
        ignore: [],
        reply: answer({ action, output: {}, ec2Query }),
      }),
    ),
  );
