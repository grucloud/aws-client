import { format } from "prettier";
import {
  all,
  and,
  append,
  assign,
  callProp,
  eq,
  filter,
  filterOut,
  find,
  first,
  flatMap,
  flatten,
  get,
  identity,
  isEmpty,
  isIn,
  keys,
  last,
  map,
  not,
  or,
  pipe,
  pluck,
  prepend,
  some,
  switchCase,
  unless,
  values,
  when,
} from "riocuru";
import { findShape, isJsonString, toClassName, type } from "./shapes.js";

// The declarations of the v3 clients, with the names of the AWS SDK

const localName = pipe(callProp("split", "#"), last);

// The names that TypeScript has too, as in the AWS SDK: _Object
const GLOBALS = [
  "Error",
  "Exclude",
  "InstanceType",
  "Object",
  "Parameters",
  "Record",
  "Stream",
];

const capitalize = (name) => name[0].toUpperCase() + name.slice(1);

const typeName = pipe(localName, capitalize, when(isIn(GLOBALS), prepend("_")));

const traitOf = (name) => get(["traits", "smithy.api#" + name]);

const has = (name) => pipe(traitOf(name), not(eq(undefined)));

const isStructure = or(type("structure"), type("union"));

const isEnum = or(type("enum"), type("intEnum"), has("enum"));

const isNamed = or(isStructure, isEnum);

const UNIT = "smithy.api#Unit";

const SCALARS = {
  string: "string",
  boolean: "boolean",
  timestamp: "Date",
  blob: "Uint8Array",
  document: "core.DocumentType",
};

const scalarType = ({ shape }) => SCALARS[shape.type] ?? "number";

// { shapes, target } => the text of a type
const typeOf = pipe(
  assign({ shape: findShape }),
  // describeType is not defined yet.
  (described) => describeType(described),
);

const itemOf =
  (field) =>
  ({ shapes, shape }) => ({ shapes, target: shape[field].target });

// The type of a list or of a map, whose items may be null
const itemType = (field) =>
  switchCase(
    pipe(get("shape"), has("sparse")),
    pipe(itemOf(field), typeOf, (text) => `(${text} | null)`),
    pipe(itemOf(field), typeOf),
  );

const listType = pipe(itemType("member"), append("[]"));

const mapType = pipe(
  all({
    value: itemType("value"),
    key: pipe(itemOf("key"), assign({ shape: findShape })),
  }),
  switchCase(
    pipe(get("key.shape"), isEnum),
    ({ value, key }) => `Partial<Record<${typeName(key.target)}, ${value}>>`,
    ({ value }) => `Record<string, ${value}>`,
  ),
);

const isEventStream = and(type("union"), has("streaming"));

const describeType = switchCase(
  pipe(get("shape"), isEventStream),
  ({ target }) => `AsyncIterable<${typeName(target)}>`,
  pipe(get("shape"), isNamed),
  pipe(get("target"), typeName),
  pipe(get("shape"), type("list")),
  listType,
  pipe(get("shape"), type("map")),
  mapType,
  pipe(get("shape"), and(type("string"), isJsonString)),
  "Parameters<typeof JSON.stringify>[0]",
  scalarType,
);

const isOutput = eq(get("direction"), "output");

const isS3 = eq(get("service"), "s3");

const isBlob = pipe(findShape, type("blob"));

const isStreaming = pipe(findShape, has("streaming"));

const memberType = pipe(
  assign({ target: get("member.target") }),
  switchCase(
    and(isBlob, isStreaming),
    "core.StreamingBlob",
    // The model has a text, and the AWS SDK a date.
    eq(get("target"), "com.amazonaws.s3#Expires"),
    "Date",
    eq(get("target"), "smithy.api#Unit"),
    "{}",
    typeOf,
  ),
);

const isS3ControlAccountId = eq(
  get("target"),
  "com.amazonaws.s3control#AccountId",
);

// The client fills an idempotency token, and S3 Control makes AccountId optional in the SDK.
const isRequired = and(
  has("required"),
  not(has("idempotencyToken")),
  not(isS3ControlAccountId),
);

const lines = callProp("join", "\n");

const membersIn = pipe(get("shape.members", {}), Object.entries);

// { shapes, shape, … } => the members of the structure, with these other fields
const membersOf = (context) =>
  pipe(
    context,
    membersIn,
    map(([name, member]) => ({ ...context, name, member })),
  );

const property = pipe(
  all({
    name: get("name"),
    mark: pipe(get("member"), switchCase(isRequired, "", "?")),
    text: memberType,
  }),
  ({ name, mark, text }) => `${name}${mark}: ${text} | undefined;`,
);

// The text of a date which cannot be read
const expiresString = switchCase(
  and(isS3, isOutput, get("shape.members.Expires")),
  ["ExpiresString?: string | undefined;"],
  [],
);

const interfaceSource = pipe(
  all({
    typeName: get("typeName"),
    properties: pipe(membersOf, map(property), lines),
    extra: expiresString,
  }),
  ({ typeName, properties, extra }) =>
    `export interface ${typeName} {${properties}${extra}}`,
);

// Only one of the members of a union has a value.
const others = (names) => (name) =>
  pipe(
    names,
    filterOut(eq(name)),
    map(append("?: never;")),
    callProp("join", ""),
  );

const unionMember = ({ names, name, text }) =>
  `interface ${name}Member { ${name}: ${text}; ${others(names)(name)} $unknown?: never; }`;

const unionSource = pipe(
  all({
    typeName: get("typeName"),
    names: pipe(membersIn, map(first)),
    members: pipe(membersOf, map(all({ name: get("name"), text: memberType }))),
  }),
  assign({
    union: ({ typeName, names }) =>
      pipe(
        names,
        map((name) => `${typeName}.${name}Member | `),
        callProp("join", ""),
      ),
    interfaces: ({ names, members }) =>
      members.map((member) => unionMember({ names, ...member })),
  }),
  ({ typeName, names, union, interfaces }) => [
    `export type ${typeName} = ${union}${typeName}.$UnknownMember;`,
    `export declare namespace ${typeName} {`,
    ...interfaces,
    `interface $UnknownMember { ${others(names)("$unknown")} $unknown: [string, any]; }`,
    "}",
  ],
  lines,
);

const isNumeric = type("intEnum");

// Without names, there is a type but no constant, as in the AWS SDK.
const isUnnamed = pipe(traitOf("enum"), some(not(get("name"))));

// ['STANDARD: "STANDARD"', …], sorted as the ones of the AWS SDK
const enumMembers = (separator) =>
  pipe(
    switchCase(
      isNumeric,
      pipe(
        get("members"),
        Object.entries,
        map(([name, member]) => [name, traitOf("enumValue")(member)]),
      ),
      has("enum"),
      pipe(
        traitOf("enum"),
        map(({ name, value }) => [name, value]),
        callProp("toSorted"),
      ),
      pipe(
        get("members"),
        Object.entries,
        map(([name, member]) => [name, traitOf("enumValue")(member) ?? name]),
        callProp("toSorted"),
      ),
    ),
    map(([name, value]) => name + separator + JSON.stringify(value)),
  );

// As an enum of TypeScript, the one of numbers also gives a name: { 3: "MEMORY_3" }
const reverseMembers = pipe(
  get("members"),
  Object.entries,
  map(
    ([name, member]) =>
      `${traitOf("enumValue")(member)}: ${JSON.stringify(name)}`,
  ),
);

const enumSource = ({ typeName, shape }) =>
  pipe(
    shape,
    switchCase(
      isUnnamed,
      pipe(
        traitOf("enum"),
        map(({ value }) => JSON.stringify(value)),
        callProp("join", " | "),
        (union) => `export type ${typeName} = ${union};`,
      ),
      isNumeric,
      pipe(
        enumMembers(" = "),
        (members) => `export declare enum ${typeName} { ${members} }`,
      ),
      pipe(
        enumMembers(": "),
        map(prepend("readonly ")),
        lines,
        (members) => `export declare const ${typeName}: { ${members} };
export type ${typeName} = (typeof ${typeName})[keyof typeof ${typeName}];`,
      ),
    ),
  );

const declarationSource = switchCase(
  pipe(get("shape"), type("structure")),
  interfaceSource,
  pipe(get("shape"), type("union")),
  unionSource,
  enumSource,
);

const targetsOf = pipe(
  all([
    pipe(get("members", {}), values),
    get("member"),
    get("key"),
    get("value"),
  ]),
  flatten,
  filter(Boolean),
  pluck("target"),
);

const usedBy = pipe(findShape, targetsOf);

const isNew = ({ seen }) => not((target) => seen.has(target));

// The shapes that the targets use, themselves included: one level at each call
const reach = ({ shapes, seen, targets }) =>
  pipe(
    targets,
    filter(isNew({ seen })),
    switchCase(
      isEmpty,
      [...seen],
      pipe(
        (targets) => ({
          shapes,
          seen: new Set([...seen, ...targets]),
          targets: targets.flatMap((target) => usedBy({ shapes, target })),
        }),
        reach,
      ),
    ),
  );

const directionsOf = pipe(
  flatMap(({ input, output }) => [
    [input.target, "input"],
    [output.target, "output"],
  ]),
  Object.fromEntries,
);

const rootsOf = all([
  pipe(get("directions"), keys),
  pipe(get("exceptions"), flatMap(pipe(get("shape"), targetsOf))),
]);

const usedShapes = pipe(
  all({
    shapes: get("shapes"),
    seen: () => new Set(),
    targets: pipe(rootsOf, flatten),
  }),
  reach,
  filterOut(eq(UNIT)),
);

// { shapes, service, operations, exceptions } => the types of the values
const namedShapes = pipe(
  assign({ directions: pipe(get("operations"), directionsOf) }),
  assign({ targets: usedShapes }),
  ({ targets, shapes, service, directions }) =>
    targets.map((target) => ({
      typeName: typeName(target),
      direction: directions[target],
      shape: findShape({ shapes, target }),
      shapes,
      service,
    })),
  filter(pipe(get("shape"), isNamed)),
  // The exceptions of a stream of events are classes.
  filterOut(pipe(get("shape"), has("error"))),
);

const shapeSources = pipe(namedShapes, map(declarationSource));

// The settings that only one service has
const SETTINGS = {
  s3: `
  forcePathStyle?: boolean;
  /** Sends the requests for a bucket through CloudFront */
  useAccelerateEndpoint?: boolean;
  /** Signs the requests for the directory buckets without a session */
  disableS3ExpressSessionAuth?: core.Setting<boolean>;
  /** Sends a request again to the region of its bucket */
  followRegionRedirects?: boolean;
  requestChecksumCalculation?: core.Setting<core.ChecksumMode>;
  responseChecksumValidation?: core.Setting<core.ChecksumMode>;
  /** Used in place of the ones of the client: { XXHASH64: class } */
  checksumAlgorithms?: Record<string, core.ChecksumConstructor>;`,
  sqs: `
  /** Sends the requests to the region of the QueueUrl, true by default */
  useQueueUrlAsEndpoint?: boolean;
  /** Verifies the MD5 of the messages in place of the one of Node.js, or false: they are not verified */
  md5?: core.ChecksumConstructor | false;`,
};

// The one of S3 accepts more in requestHandler.
const CONFIGS = { s3: "core.NodeClientConfig" };

const clientSource = ({ service, className, baseException }) => `
export interface ${className}ClientConfig extends ${CONFIGS[service] ?? "core.ClientConfig"} {${SETTINGS[service] ?? ""}}
export declare class ${className}Client extends core.Client<"${className}", ${className}ClientConfig> {}
export declare class ${baseException} extends core.ServiceException {}`;

const retryableSource = switchCase(
  Boolean,
  pipe(
    switchCase(get("throttling"), "{ throttling: boolean }", "{}"),
    (text) => `\n  readonly $retryable: ${text};`,
  ),
  "",
);

const exceptionSource = ({ shapes, baseException, retryable, name, shape }) =>
  pipe(
    { shapes, shape },
    membersOf,
    filterOut(eq(get("name"), "message")),
    map(property),
    lines,
    (properties) => `
export declare class ${name} extends ${baseException} {
  readonly name: "${name}";
  readonly $fault: "${traitOf("error")(shape)}";${retryableSource(retryable[name])}
  ${properties}
  constructor(options: core.ExceptionOptions<${name}>);
}`,
  );

const heritage = pipe(
  filterOut(eq(UNIT)),
  map(unless(callProp("startsWith", "core."), typeName)),
  switchCase(isEmpty, "", pipe(callProp("join", ", "), prepend("extends "))),
);

// The type of a body depends on the direction, in the commands only: a text can be sent, not received.
const BODIES = {
  input: switchCase(isStreaming, "core.StreamInput", "core.BlobInput"),
  output: switchCase(isStreaming, "core.StreamOutput", "core.BlobOutput"),
};

const isBody = and(pipe(get("member"), has("httpPayload")), isBlob);

const bodyOf = pipe(
  assign({ shape: findShape }),
  membersOf,
  map(assign({ target: get("member.target") })),
  find(isBody),
);

const bodyProperty =
  (direction) =>
  ({ name, member, ...context }) =>
    `${name}${pipe(member, switchCase(isRequired, "", "?"))}: ${pipe(context, BODIES[direction])};`;

// { shapes, target, others } => what follows the name of the interface of a command
const commandBody = (direction) =>
  pipe(
    assign({ body: bodyOf }),
    switchCase(
      get("body"),
      ({ target, others, body }) =>
        `extends ${[`Omit<${typeName(target)}, "${body.name}">`, ...others]} { ${bodyProperty(direction)(body)} }`,
      ({ target, others }) => `${heritage([target, ...others])} {}`,
    ),
  );

const operationSource = ({
  shapes,
  className,
  action,
  mark,
  input,
  output,
}) => `
export interface ${action}CommandInput ${commandBody("input")({ shapes, target: input.target, others: [] })}
export interface ${action}CommandOutput ${commandBody("output")({ shapes, target: output.target, others: ["core.MetadataBearer"] })}
export declare class ${action}Command extends core.Command<"${className}", ${action}CommandInput, ${action}CommandOutput> {
  constructor(input${mark}: ${action}CommandInput);
}`;

const methodSource = ({ action, mark }) =>
  `${action[0].toLowerCase()}${action.slice(1)}(input${mark}: ${action}CommandInput, options?: core.SendOptions): Promise<${action}CommandOutput>;`;

const aggregateSource = ({ className, operations }) => `
export declare class ${className} extends ${className}Client {
  ${pipe(operations, map(methodSource), lines)}
}`;

const paginatorSource = ({ className, action }) =>
  `export declare const paginate${action}: (config: ${className}PaginationConfiguration, input: ${action}CommandInput, options?: core.SendOptions) => core.Paginator<${action}CommandOutput>;`;

const paginationSource = ({ className }) =>
  `export interface ${className}PaginationConfiguration extends core.PaginationConfiguration<${className}Client> {}`;

const waiterSource = ({ className, baseException, name, action }) => `
export declare const waitFor${name}: (config: core.WaiterConfiguration<${className}Client>, input: ${action}CommandInput) => Promise<core.WaiterResult<${action}CommandOutput | ${baseException}>>;
export declare const waitUntil${name}: (config: core.WaiterConfiguration<${className}Client>, input: ${action}CommandInput) => Promise<core.WaiterResult<${action}CommandOutput>>;`;

const actionsOf = pipe(get("operations"), pluck("action"));

const paginatorSources = ({ className, paginators, ...context }) =>
  pipe(
    context,
    actionsOf,
    filter((action) => action in paginators),
    map((action) => paginatorSource({ className, action })),
    unless(isEmpty, (sources) => [paginationSource({ className }), ...sources]),
  );

const waiterSources = ({ className, baseException, waiters, ...context }) =>
  pipe(context, actionsOf, (actions) =>
    pipe(
      waiters,
      Object.entries,
      filter(pipe(get("1.action"), isIn(actions))),
      map(([name, { action }]) =>
        waiterSource({ className, baseException, name, action }),
      ),
    ),
  );

const needsInput = pipe(
  findShape,
  get("members", {}),
  values,
  some(isRequired),
);

const operationOf = ([id, { input, output }]) => ({
  action: localName(id),
  input,
  output,
});

const markOf = ({ shapes }) =>
  pipe(
    ({ input: { target } }) => ({ shapes, target }),
    switchCase(needsInput, "", "?"),
  );

// The operations that the client has
const operationsOf = ({ shapes, data: { operations } }) =>
  pipe(
    shapes,
    Object.entries,
    filter(pipe(get(1), type("operation"))),
    map(operationOf),
    filter(({ action }) => action in operations),
    map(assign({ mark: markOf({ shapes }) })),
  );

const exceptionsOf = pipe(
  get("shapes"),
  Object.entries,
  filter(pipe(get(1), has("error"))),
  map(([id, shape]) => ({ name: localName(id), shape })),
);

// The source of each item of a field, with the other fields
const each =
  ({ field, source }) =>
  ({ [field]: items, ...context }) =>
    items.map((item) => source({ ...context, ...item }));

const baseExceptionOf = ({ className, exceptions }) =>
  pipe(
    exceptions,
    switchCase(
      some(eq(get("name"), `${className}ServiceException`)),
      `${className}SyntheticServiceException`,
      `${className}ServiceException`,
    ),
  );

const contextOf = ({ service, raw }) =>
  pipe(
    (data) => ({
      ...data.v3,
      className: toClassName(data.v3.serviceId),
      service,
      data,
      shapes: JSON.parse(raw).shapes,
    }),
    assign({ operations: operationsOf, exceptions: exceptionsOf }),
    assign({ baseException: baseExceptionOf }),
  );

const constantSource = ({ typeName, shape }) =>
  pipe(
    shape,
    all([switchCase(isNumeric, reverseMembers, []), enumMembers(": ")]),
    flatten,
    (members) => `export const ${typeName} = { ${members} };`,
  );

// The values of the enumerations, such as StorageClass.STANDARD => a file .js
export const enumsSource = (options) =>
  pipe(
    contextOf(options),
    namedShapes,
    filter(pipe(get("shape"), and(isEnum, not(isUnnamed)))),
    map(constantSource),
    prepend("// Generated by npm run compile. Do not edit."),
    lines,
    (source) => format(source, { parser: "babel" }),
  );

// { service, raw: the model of Smithy } => the compiled model => a file .d.ts
export const typesSource = ({ service, raw }) =>
  pipe(
    contextOf({ service, raw }),
    all([
      () => [
        "// Generated by npm run compile. Do not edit.",
        `import type * as core from "./core.js";`,
        `export { Client as __Client, Command as $Command } from "./core.js";`,
      ],
      shapeSources,
      clientSource,
      each({ field: "exceptions", source: exceptionSource }),
      each({ field: "operations", source: operationSource }),
      aggregateSource,
      paginatorSources,
      waiterSources,
    ]),
    flatten,
    lines,
    (source) => format(source, { parser: "typescript" }),
  );

// The entry point of a client: its declarations are in another package.
export const linkSource = (
  service,
) => `// Generated by npm run compile. Do not edit.
// They need: npm install --save-dev @grucloud/aws-client-types
export * from "@grucloud/aws-client-types/${service}";
`;
