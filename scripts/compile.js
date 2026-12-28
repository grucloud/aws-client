import { errors, paginators, waiters } from "./traits.js";
import { operationsSource } from "./compileOperations.js";
import { v3Source } from "./compileV3.js";
import { enumsSource, linkSource, typesSource } from "./compileTypes.js";
import { compact } from "./compact.js";
import { writeFile } from "node:fs/promises";
import { clients, readText, select, validate, run } from "./schema.js";
import {
  errorLists,
  eventsOf,
  isBound,
  members,
  nameOf,
  restXmlOperations,
  withoutEmpty,
} from "./compileRestXml.js";
import { errorShapes, restJsonOperations } from "./compileRestJson.js";
import {
  DATE_TIME,
  findShape,
  jsonName,
  isJsonString,
  scalar,
  SELF,
  targetOf,
  type,
  wire,
} from "./shapes.js";

import {
  pipe,
  assign,
  tryCatch,
  all,
  values,
  eq,
  get,
  filter,
  map,
  find,
  flatMap,
  some,
  switchCase,
  or,
  when,
  not,
  prepend,
  and,
  callProp,
  identity,
  objOf,
  reject,
  isEmpty,
  omit,
  first,
} from "riocuru";

const upper = (name) => name[0].toUpperCase() + name.slice(1);

// EC2 Query uses separate request and response field names.
const requestName = (key) =>
  get(["traits", "aws.protocols#ec2QueryName"], pipe(wire(key), upper));

const fieldName =
  (direction) =>
  ([key, member]) =>
    pipe(member, direction(key), when(not(eq(key)), prepend(key + ":")));

const isStructure = or(type("structure"), type("union"));

// The names of the structures which contain the shape, the closest one last
const enter = ({ target, config: { ancestors = [], ...config } }) => ({
  ...config,
  ancestors: switchCase(
    () => isStructure(findShape({ shapes: config.shapes, target })),
    [...ancestors, target],
    ancestors,
  )(),
});

const isDateTime = eq(
  get(["traits", "smithy.api#timestampFormat"]),
  "date-time",
);

const shape = (config) =>
  switchCase(
    ({ target }) => config.ancestors?.includes(target),
    ({ target }) =>
      SELF + config.ancestors.length - 1 - config.ancestors.indexOf(target),
    and(() => config.restJson, isDateTime),
    DATE_TIME,
    (member) =>
      pipe(
        member,
        targetOf(config),
        findShape,
        describe(enter({ config, target: member.target })),
      ),
  );

// Tags.Tag.1: the lists of RDS name their elements, where the other ones have "member".
const listOf = (config) =>
  pipe(
    get("member"),
    all([
      shape(config),
      switchCase(() => config.hasListNames, wire("member"), "member"),
    ]),
    when(eq(get(1), "member"), ([type]) => [type]),
  );

const describe = (config) =>
  switchCase(
    isStructure,
    pipe(
      get("members"),
      Object.entries,
      map((pair) => [
        fieldName(config.direction)(pair),
        shape(config)(pair[1]),
      ]),
      Object.fromEntries,
    ),
    type("list"),
    listOf(config),
    type("map"),
    ({ key, value }) => [
      wire("key")(key),
      wire("value")(value),
      shape(config)(value),
    ],
    // JSON has two formats of dates, AWS Query has only this one.
    and(() => config.restJson, isDateTime),
    DATE_TIME,
    and(() => config.restJson, type("string"), isJsonString),
    "json",
    ({ type }) => scalar[type],
  );

const hasProtocol = (name) =>
  pipe(values, find(type("service")), get("traits", {}), (traits) =>
    Object.hasOwn(traits, `aws.protocols#${name}`),
  );

const outputOf = ({ shapes, output }) =>
  findShape({ shapes, target: output.target });

// StartLiveTail of CloudWatch Logs: { events: [field, shapes], hostPrefix: "stream-" }
const specific = pipe(
  all({
    events: ({ shapes, output, outputName }) =>
      pipe(
        { shapes, output },
        outputOf,
        eventsOf({
          shapes,
          shapeOf: shape({ shapes, restJson: true, direction: outputName }),
        }),
      ),
    hostPrefix: get(["traits", "smithy.api#endpoint", "hostPrefix"]),
  }),
  withoutEmpty,
);

// The operations of AWS Query and AWS JSON are all sent to the same path.
const others = switchCase(
  get("hasPath"),
  ({ traits }) => [traits["smithy.api#http"].uri],
  pipe(specific, isEmpty),
  () => [],
  pipe(specific, (options) => [options]),
);

const operations =
  ({ inputName, outputName }) =>
  ({ shapes, restJson, hasPath, hasListNames }) =>
    pipe(
      shapes,
      Object.entries,
      filter(([, def]) => type("operation")(def)),
      map(([id, { input, output, traits }]) => [
        id.split("#")[1],
        [
          shape({ shapes, restJson, hasListNames, direction: inputName })(
            input,
          ),
          shape({ shapes, restJson, hasListNames, direction: outputName })(
            output,
          ),
          ...others({ shapes, outputName, hasPath, output, traits }),
        ],
      ]),
      Object.fromEntries,
    );

// The operations which AWS accepts without a signature
const unsigned = pipe(
  Object.entries,
  filter(([, { traits }]) =>
    pipe({ ...traits }, get(["smithy.api#auth"], ["sigv4"]), isEmpty),
  ),
  map(([id]) => id.split("#")[1]),
);

const queryNames = switchCase(
  eq("ec2"),
  () => ({ inputName: requestName, outputName: wire }),
  () => ({ inputName: wire, outputName: wire }),
);

const ownName = (key) => () => key;

const awsJsonNames = { inputName: ownName, outputName: ownName };

const jsonNames = { inputName: jsonName, outputName: jsonName };

const isAwsJson = or(hasProtocol("awsJson1_0"), hasProtocol("awsJson1_1"));

// The name of an error comes from the answer, except for SQS: its errors have the codes of
// AWS Query, which it used before.
const isQueryCompatible = hasProtocol("awsQueryCompatible");

const hasOwnNames = or(
  and(isAwsJson, not(isQueryCompatible)),
  hasProtocol("restXml"),
);

const operationShapes = (shapes) =>
  pipe(
    shapes,
    values,
    filter(type("operation")),
    flatMap(({ input, output }) => [input, output]),
    map(({ target }) => findShape({ shapes, target })),
  );

// The parameters of Account are all in the body: its operations have a shorter format.
const isBoundJson = and(
  hasProtocol("restJson1"),
  pipe(operationShapes, some(pipe(members, some(isBound)))),
);

// Without a name, the format of the operations tells which protocol it is.
const protocol = switchCase(
  hasProtocol("awsJson1_0"),
  "awsJson1_0",
  hasProtocol("awsJson1_1"),
  "awsJson1_1",
  isBoundJson,
  "restJson1",
  undefined,
);

const serviceName = pipe(
  Object.entries,
  find(pipe(get(1), type("service"))),
  first,
  nameOf,
);

const jsonDirection = switchCase(
  hasProtocol("restJson1"),
  () => jsonName,
  () => ownName,
);

const describeJson = (shapes) => ({
  shapes,
  describe: describe({
    shapes,
    restJson: true,
    direction: jsonDirection(shapes),
  }),
});

const hasJson = or(hasProtocol("restJson1"), isAwsJson);

const compileOperations = (service) =>
  switchCase(
    hasProtocol("restXml"),
    restXmlOperations,
    isBoundJson,
    pipe(describeJson, restJsonOperations),
    hasProtocol("restJson1"),
    pipe(
      all({
        shapes: identity,
        restJson: true,
        hasPath: () => true,
      }),
      operations(jsonNames),
    ),
    isAwsJson,
    pipe(
      all({
        shapes: identity,
        restJson: true,
      }),
      operations(awsJsonNames),
    ),
    pipe(
      // EC2 has no name for the elements in its requests: Filter.1
      all({
        shapes: identity,
        hasListNames: () => pipe(service, not(eq("ec2"))),
      }),
      operations(queryNames(service)),
    ),
  );

const sdkName = pipe(
  values,
  find(type("service")),
  get(["traits", "aws.api#service", "sdkId"]),
);

// { NotFoundException: "client" }, or "server"
const exceptions = pipe(
  Object.entries,
  filter(get(["1", "traits", "smithy.api#error"])),
  map(([id, { traits }]) => [id.split("#")[1], traits["smithy.api#error"]]),
  Object.fromEntries,
);

// The AWS SDK tries this one again too, without a trait in the model.
const RETRYABLE = { "com.amazonaws.sts#IDPCommunicationErrorException": {} };

// { TooManyRequestsException: { throttling: true } }, the errors which the client tries again
const retryable = pipe(
  Object.entries,
  map(([id, { traits }]) => [
    id.split("#")[1],
    traits?.["smithy.api#retryable"] ?? RETRYABLE[id],
  ]),
  filter(get(1)),
  Object.fromEntries,
);

const hasToken = get(["1", "traits", "smithy.api#idempotencyToken"]);

// { RunInstances: "ClientToken" }, the field that the AWS SDK fills when it is missing
const tokens = (shapes) =>
  pipe(
    shapes,
    Object.entries,
    filter(([, def]) => type("operation")(def)),
    map(([id, { input }]) => [
      id.split("#")[1],
      pipe(
        shapes,
        get([input?.target, "members"], {}),
        Object.entries,
        find(hasToken),
        first,
      ),
    ]),
    filter(get(1)),
    Object.fromEntries,
  );

// The XML namespace of the bodies of REST-XML
const xmlNamespace = switchCase(
  hasProtocol("restXml"),
  pipe(
    values,
    find(type("service")),
    get(["traits", "smithy.api#xmlNamespace", "uri"]),
  ),
  undefined,
);

export const compile = (service) =>
  pipe(
    validate(service),
    all({
      version: pipe(values, find(type("service")), get("version")),
      unsigned,
      errors: switchCase(hasOwnNames, () => ({}), errors),
      queryCompatible: switchCase(isQueryCompatible, true, undefined),
      protocol,
      target: switchCase(isAwsJson, serviceName, undefined),
      errorShapes: switchCase(
        hasJson,
        pipe(describeJson, errorShapes),
        hasProtocol("restXml"),
        errorLists,
        () => ({}),
      ),
      v3: all({
        serviceId: sdkName,
        exceptions,
        retryable,
        tokens,
        paginators,
        waiters,
      }),
      xmlNamespace,
      operations: compileOperations(service),
    }),
    when(pipe(get("unsigned"), isEmpty), omit(["unsigned"])),
    when(pipe(get("errors"), isEmpty), omit(["errors"])),
    when(pipe(get("errorShapes"), isEmpty), omit(["errorShapes"])),
    when(not(get("v3.serviceId")), omit(["v3"])),
    compact,
    // Leaves out the fields which are undefined.
    JSON.stringify,
    JSON.parse,
  );

const localModel = ({
  service,
  path = new URL(`${service}/smithy.json`, clients),
}) =>
  pipe(
    path,
    tryCatch(readText("utf8"), (error) =>
      reject(
        new Error(
          `Cannot read ${error.path}. Run npm run download -- ${service} first.`,
          { cause: error },
        ),
      ),
    ),
  );

export const build = pipe(
  assign({ raw: localModel }),
  assign({
    data: ({ service, raw }) => pipe(raw, JSON.parse, compile(service)),
  }),
);

const saveCompiled = ({ service, raw, data }) =>
  pipe(
    data,
    all({
      [`${service}/operations.js`]: operationsSource(service),
      [`${service}/enums.js`]: enumsSource({ service, raw }),
      [`${service}/v3.js`]: v3Source(service),
      [`${service}/v3.d.ts`]: () => linkSource(service),
      [`../types/${service}.d.ts`]: typesSource({ service, raw }),
    }),
    Object.entries,
    map(([file, source]) => writeFile(new URL(file, clients), source)),
    (files) => Promise.all(files),
  );

const compileModels = pipe(select, map(build), map(saveCompiled));

run({ main: import.meta.main, command: compileModels });
