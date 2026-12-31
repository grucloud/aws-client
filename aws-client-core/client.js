import { addToken } from "./idempotency.js";
import {
  and,
  filterOut,
  isEmpty,
  keys,
  tap,
  unless,
  all,
  first,
  pipe,
  assign,
  get,
  when,
  isFunction,
  applyTo,
  reject,
  switchCase,
  or,
  tryCatch,
  not,
  noop,
  identity,
  isIn,
  eq,
  prepend,
  includes,
  lt,
} from "riocuru";

import { operationOf } from "./schema.js";
import * as json from "./json.js";
import * as query from "./query.js";
import * as jsonRest from "./restJson.js";
import * as xmlRest from "./restXml.js";
import * as xml from "./xml.js";
import { sign, signQueryUrl, signUrl } from "./sign.js";
import { cacheCredentials } from "./credentials.js";
import {
  checkEndpoint,
  endpointError,
  endpointFor,
  suffixOf,
} from "./endpoint.js";
import { globalRegionOf, partition } from "./partitions.js";
import { joinPath } from "./url.js";

export {
  cacheCredentials,
  endpointError,
  endpointFor,
  globalRegionOf,
  partition,
  signQueryUrl,
  suffixOf,
};

const invalid = (message) => () => reject(new TypeError(message));

const headersFor = switchCase(get("unsigned"), get("headers"), sign);

const post =
  ({ contentType, encode }) =>
  ({ path, url, ...request }) =>
    pipe(request, encode, (body) => ({
      method: "POST",
      url: joinPath({ url, path }),
      headers: { "content-type": contentType },
      body,
    }));

const awsQuery = {
  toRequest: post({
    contentType: "application/x-www-form-urlencoded; charset=utf-8",
    encode: query.encode,
  }),
  read: xml.read,
  redirect: "error",
};

const restJson = {
  toRequest: post({ contentType: "application/json", encode: json.encode }),
  read: json.read,
  redirect: "error",
};

// DynamoDB_20120810.ListTables
const toTarget = ({ target, action }) => `${target}.${action}`;

const awsJson = (version) => ({
  toRequest: (config) =>
    pipe(
      config,
      post({
        contentType: `application/x-amz-json-${version}`,
        encode: json.encode,
      }),
      assign({
        headers: ({ headers }) => ({
          ...headers,
          "x-amz-target": toTarget(config),
          ...(config.queryCompatible && { "x-amzn-query-mode": "true" }),
        }),
      }),
    ),
  read: json.readRpc,
  redirect: "error",
});

const boundJson = {
  toRequest: jsonRest.toRequest,
  read: jsonRest.read,
  redirect: "error",
};

const restXml = {
  toRequest: xmlRest.toRequest,
  read: xmlRest.read,
  // S3 answers 301 for another region, and tells which one.
  redirect: "manual",
};

// stream-logs.us-east-1.amazonaws.com, for the operations which have their own host
const addHostPrefix = when(
  and(get("hostPrefix"), not(get("disableHostPrefix"))),
  assign({
    url: ({ url, hostPrefix }) =>
      new URL(url.href.replace("://", `://${hostPrefix}`)),
  }),
);

// As in the AWS SDK, hidden from the fields of the error
const addResponse = ({ status, headers }) =>
  tap((error) =>
    Object.defineProperty(error, "$response", {
      value: {
        statusCode: pipe(error, get("$metadata.httpStatusCode", status)),
        headers: Object.fromEntries(headers),
        // The text of an answer which could not be read
        body: error.$responseBodyText,
      },
    }),
  );

const readWith = (read) =>
  tryCatch(read, (error, response) =>
    pipe(error, addResponse(response), reject),
  );

const encodeAndSend = ({
  protocol,
  transport,
  clock,
  signal,
  handlerOptions,
  composeRequest = pipe,
  verify = noop,
  extraHeaders,
  ...config
}) =>
  pipe(
    config,
    addHostPrefix,
    protocol.toRequest,
    composeRequest(
      assign({
        headers: pipe(
          (request) => ({
            ...config,
            ...request,
            headers: {
              ...extraHeaders,
              ...request.headers,
              ...config.retryHeaders,
            },
            date: clock(),
          }),
          headersFor,
        ),
      }),
      ({ url, ...request }) =>
        transport(url, {
          ...request,
          handlerOptions,
          signal,
          redirect: protocol.redirect,
        }),
      pipe(config, protocol.read, readWith),
    ),
    tap(pipe((output) => ({ ...config, output }), verify)),
  );

const urlHeaders = (names) =>
  reject(new TypeError(`A signed URL cannot have the headers ${names}`));

// A signed URL is opened without these headers.
const checkHeaders = pipe(
  get("headers"),
  keys,
  filterOut(eq("x-amz-content-sha256")),
  unless(isEmpty, urlHeaders),
);

const WEEK = 7 * 24 * 3600;

const checkExpiration = when(
  pipe(get("expiresIn"), lt(WEEK)),
  invalid(`A signed URL expires in at most ${WEEK} seconds, one week`),
);

const encodeAndSignUrl = ({ protocol, clock, ...config }) =>
  pipe(
    config,
    tap(checkExpiration),
    protocol.toRequest,
    tap(checkHeaders),
    ({ method, url }) => ({ ...config, method, url, date: clock() }),
    signUrl,
  );

// Some operations of a service have another endpoint, or other credentials.
const withAdapter = (send) =>
  pipe(
    when(get("adapt"), (context) => context.adapt(encodeAndSend)(context)),
    send,
  );

const withCredentials = (send) =>
  pipe(
    assign({
      credentials: pipe(get("credentials"), when(isFunction, applyTo())),
    }),
    switchCase(
      or(
        not(get("credentials.accessKeyId")),
        not(get("credentials.secretAccessKey")),
      ),
      invalid("Missing AWS credentials"),
      pipe(
        tap(({ onCredentials, credentials }) => onCredentials?.(credentials)),
        withAdapter(send),
      ),
    ),
  );

const request = switchCase(
  get("unsigned"),
  encodeAndSend,
  withCredentials(encodeAndSend),
);

const requestUrl = withCredentials(encodeAndSignUrl);

// The protocols which are named in the model
const named = {
  awsJson1_0: ([shape, output, options]) => ({
    ...options,
    shape,
    output,
    protocol: awsJson("1.0"),
  }),
  awsJson1_1: ([shape, output, options]) => ({
    ...options,
    shape,
    output,
    protocol: awsJson("1.1"),
  }),
  restJson1: all({
    hostPrefix: get("hostPrefix"),
    operation: identity,
    protocol: () => boundJson,
  }),
};

// See README.md for the format of the operations of each protocol.
const describeByShape = switchCase(
  not(Array.isArray),
  (operation) => ({ operation, protocol: restXml }),
  all({
    shape: first,
    output: get("1"),
    path: get("2"),
    protocol: switchCase(
      get("2"),
      () => restJson,
      () => awsQuery,
    ),
  }),
);

const describe = ({ protocol }) =>
  pipe(
    named,
    get([protocol], () => describeByShape),
  );

// Earlier clients supply a compact model and call by name.
const resolveOperation = switchCase(
  get("operations"),
  pipe(operationOf, (lookup) => all({ action: identity, schema: lookup })),
  () => identity,
);

// The operations are imported, not named.
const unknownAction = ({ operation, service }) =>
  `Unknown ${service} action: ${operation?.action ?? operation}. ` +
  `Import the operation from @grucloud/aws-client-${service}.`;

// Prepare once outside a caller's retry loop, including the idempotency token.
const withPreparation = (dispatch) =>
  pipe(
    () =>
      (...[operation, input = {}, options]) =>
        pipe(
          () => ({ token: operation?.token, input }),
          addToken,
          (params) => () => dispatch(operation, params, options),
        )(),
    (prepare) =>
      Object.defineProperty((...args) => prepare(...args)(), "prepare", {
        value: prepare,
      }),
  )();

const invoke =
  ({ model, signingName, send, resolve = resolveOperation(model) }) =>
  (config) =>
  // eslint-disable-next-line riocuru/no-multiple-params -- Public operation, input and optional transport settings.
  (operation, input = {}, options = {}) =>
    pipe(
      operation,
      switchCase(
        switchCase(
          () => model.operations,
          (action) => Object.hasOwn(model.operations, action),
          and(eq(get("service"), config.service), get("action"), get("schema")),
        ),
        pipe(resolve, ({ action, schema }) =>
          pipe(
            config,
            assign({
              action,
              input,
              version: model.version,
              unsigned: pipe(model, get("unsigned", []), includes(action)),
              ...describe(model)(schema),
              target: model.target,
              errorShapes: model.errorShapes,
              namespace: model.xmlNamespace,
              errors: model.errors,
              queryCompatible: model.queryCompatible,
              service: signingName,
              signal: options.abortSignal,
              handlerOptions: options.handlerOptions,
              // In a function: assign would call it.
              onCredentials: () => options.onCredentials,
              retryHeaders: options.retryHeaders,
              composeRequest: () => options.composeRequest,
              streaming: options.streaming,
              checksum: options.checksum,
              expiresIn: options.expiresIn ?? 900,
            }),
            send,
          ),
        ),
        invalid(unknownAction({ operation, ...config })),
      ),
    );

const noRegion = invalid("Missing AWS region");

const badEndpoint = invalid(
  "Expected an HTTP(S) endpoint, without query string nor credentials",
);

const invalidUrl = or(
  get("search"),
  get("hash"),
  get("username"),
  get("password"),
  pipe(get("protocol"), not(isIn(["https:", "http:"]))),
);

// service: the end of the name of the package. signingName: the one of the signature and of
// the endpoint, logs for cloudwatch-logs.
const create =
  ({
    service,
    signingName = service,
    model,
    send = request,
    ec2Query = false,
    isGovFips,
    endpointForRegion = endpointFor({ service: signingName, isGovFips }),
    check = checkEndpoint,
    signingRegion = identity,
    adapter = noop,
  }) =>
  ({
    region,
    credentials,
    endpoint,
    forcePathStyle = Boolean(endpoint),
    fetch: transport = globalThis.fetch,
    clock = () => new Date(),
    disableS3ExpressSessionAuth = false,
    useFipsEndpoint = false,
    useDualstackEndpoint = false,
    useAccelerateEndpoint = false,
    disableHostPrefix = false,
    useQueueUrlAsEndpoint = true,
    // From the environment or from the files, for the v3 clients
    isEndpointConfigured = false,
    md5,
  }) =>
    pipe(
      {
        service,
        ec2Query,
        region,
        credentials,
        transport,
        clock,
        endpoint,
        useFipsEndpoint,
        useDualstackEndpoint,
        useAccelerateEndpoint,
        disableHostPrefix,
        useQueueUrlAsEndpoint,
        isEndpointConfigured,
        md5,
      },
      assign({
        problem: check,
        region: pipe(get("region"), signingRegion),
        credentials: pipe(
          get("credentials"),
          when(isFunction, cacheCredentials({ clock })),
        ),
        url: pipe(
          switchCase(get("endpoint"), get("endpoint"), endpointForRegion),
          (url) => new URL(url),
        ),
        isCustom: () => forcePathStyle,
        isEndpoint: () => Boolean(endpoint),
        isSessionDisabled: () => disableS3ExpressSessionAuth,
        adapt: adapter,
      }),
      switchCase(
        pipe(get("url"), invalidUrl),
        () => badEndpoint,
        get("problem"),
        ({ problem }) =>
          () =>
            endpointError(problem),
        invoke({ model, signingName, send }),
      ),
    );

export const client = (definition) =>
  pipe(
    switchCase(get("region"), create(definition), () => noRegion),
    withPreparation,
  );

// Gives a signed URL instead of sending the request. Only for the REST-XML protocol.
export const presigner = (definition) =>
  client({ ...definition, send: requestUrl });
