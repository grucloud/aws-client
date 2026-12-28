/* eslint-disable riocuru/no-class, riocuru/no-multiple-params -- The classes of the AWS SDK. */
import { createStack, sendWithMiddleware } from "./middleware.js";
import {
  applyTo,
  all,
  and,
  assign,
  callProp,
  eq,
  find,
  forEach,
  get,
  isFunction,
  isIn,
  lte,
  map,
  memoize,
  not,
  or,
  pick,
  pipe,
  reject,
  switchCase,
  tap,
  tryCatch,
  unless,
  values,
  when,
} from "riocuru";
import { createOnce, resolveCredentials, resolveSettings } from "./v3Config.js";
import { correctedDate, createClock, markSkew, withClock } from "./v3Clock.js";
import { toStrategy } from "./v3RetryStrategy.js";
import { withRetries } from "./v3Retry.js";
import { computeChecksum, toAlgorithms } from "./v3Checksum.js";
import { convertOutput, prepareInput, streamsOutput } from "./v3S3.js";
import {
  explainNetworkErrors,
  fromFetch,
  fromRequestHandler,
  hasStream,
  isIterable,
} from "./v3Transport.js";
import { followRedirect } from "./v3Redirect.js";
import { encodeUpload } from "./v3Upload.js";
import { isEventError, isUnreadable } from "./serviceError.js";
import { abortError, toSignal } from "./signal.js";
import { cacheCredentials } from "./credentials.js";

export { createPaginator } from "./v3Paginator.js";
export { createWaiter, orFail } from "./v3Waiter.js";

// The API of the clients of the AWS SDK, for the operations of aws-client:
// SNSClient, SNS, ListTopicsCommand, NotFoundException…

// A class with a name which is only known here
const named = ({ name, definition }) =>
  Object.defineProperty(definition, "name", { value: name });

const createBaseException = (name) =>
  named({
    name,
    definition: class extends Error {
      constructor({ message, cause, ...fields }) {
        super(message, { cause });
        // eslint-disable-next-line riocuru/no-object-assign-mutation -- The fields of an error.
        Object.assign(this, { name }, fields);
      }
    },
  });

// { $retryable: { throttling: true } }, for the errors which are tried again
const retryableOf = switchCase(
  Boolean,
  ($retryable) => ({ $retryable: { ...$retryable } }),
  () => ({}),
);

const createException =
  ({ Base, retryable = {} }) =>
  ([name, $fault]) => [
    name,
    named({
      name,
      definition: class extends Base {
        constructor(options) {
          super({ ...options, name, $fault, ...retryableOf(retryable[name]) });
        }
      },
    }),
  ];

const faultOf = switchCase(
  pipe(get("$metadata.httpStatusCode"), lte(500)),
  "server",
  "client",
);

const toOptions = (error) => ({
  $fault: faultOf(error),
  ...error,
  name: pipe(error, get("name"), when(eq("ServiceError"), "Unknown")),
  message: error.message,
  cause: error.cause,
});

const instantiate =
  ({ exceptions, Base }) =>
  (options) =>
    pipe(
      exceptions,
      get([options.name], () => Base),
      (Exception) => new Exception(options),
    );

const keepResponse = ({ $response }) =>
  tap((exception) =>
    Object.defineProperty(exception, "$response", { value: $response }),
  );

// An error of aws-client => an instance of the class of the AWS SDK. The other ones,
// a wrong input for example, do not come from the service.
const toException = (service) =>
  when(and(get("$metadata.httpStatusCode"), not(isUnreadable)), (error) =>
    pipe(error, toOptions, instantiate(service), keepResponse(error)),
  );

// A client has a requestHandler, or fetch.
export const transportOf = switchCase(
  get("requestHandler.handle"),
  pipe(get("requestHandler"), fromRequestHandler),
  pipe(
    get("fetch", () => globalThis.fetch),
    fromFetch,
  ),
);

// As in the AWS SDK, a provider is called with the configuration of its client, which has
// the region, the profile and the requestHandler of the requests to STS.
const bindCaller = (getConfig) => (provider) =>
  Object.defineProperties(
    (options) => provider({ ...options, callerClientConfig: getConfig() }),
    {
      memoized: { value: true },
      invalidate: { get: () => provider.invalidate },
    },
  );

// What is kept for all the requests of a client: as in the AWS SDK, the first maxAttempts and
// retryMode are the ones of the strategy.
const createShared = pipe(
  // Before the first request: a wrong strategy is an error.
  assign({
    retryStrategy: pipe(
      all({
        retryStrategy: get("config.retryStrategy"),
        retryMode: get("settings.retryMode"),
        maxAttempts: get("settings.maxAttempts"),
        baseDelay: get("baseDelay"),
      }),
      toStrategy,
    ),
    provider: resolveCredentials,
  }),
  assign({
    clock: pipe(
      all({
        now: get("config.clock"),
        isDisabled: get("settings.disableClockSkewCorrection"),
      }),
      createClock,
    ),
    transport: pipe(get("config"), transportOf),
  }),
  // One cache for the requests of all the regions, and for config.credentials()
  assign({
    cache: pipe(
      all({
        clock: pipe(get("clock"), correctedDate),
        keepPermanent: () => true,
      }),
      cacheCredentials,
    ),
  }),
  assign({
    credentials: switchCase(
      pipe(get("provider"), isFunction),
      ({ cache, getConfig, ...context }) =>
        pipe(context, get("provider"), cache, bindCaller(getConfig)),
      get("provider"),
    ),
  }),
  pick(["retryStrategy", "clock", "transport", "credentials"]),
);

const ENDPOINT_SETTINGS = [
  "region",
  "endpoint",
  "forcePathStyle",
  "disableS3ExpressSessionAuth",
  "useFipsEndpoint",
  "useDualstackEndpoint",
  "useAccelerateEndpoint",
];

const toInvokers = ({ factory, options }) => ({
  invoke: factory(options),
  // A client for each region, which keeps its credentials
  inRegion: memoize()((region) => factory({ ...options, region })),
});

const createInvokers = pipe(
  all({
    factory: get("factory"),
    options: ({ settings, shared }) => ({
      ...settings,
      credentials: shared.credentials,
      clock: correctedDate(shared.clock),
      fetch: withClock(shared),
    }),
  }),
  toInvokers,
);

const keyOf = pipe(get("settings"), pick(ENDPOINT_SETTINGS), JSON.stringify);

// The last ones are kept while the settings are the same: they have the sessions of S3.
const keepInvokers =
  (state = {}) =>
  (context) =>
    pipe(
      context,
      keyOf,
      unless(
        eq(() => state.key),
        (key) => {
          state.invokers = createInvokers(context);
          state.key = key;
        },
      ),
      () => state.invokers,
    );

const toConnection = ({ config, settings, shared, invokers }) => ({
  ...settings,
  ...shared,
  ...invokers,
  // fetch decompresses the answers, a requestHandler does not.
  isRaw: Boolean(config.requestHandler?.handle),
  algorithms: toAlgorithms(config.checksumAlgorithms ?? {}),
  followRegionRedirects: config.followRegionRedirects,
});

const loadShared = ({ once, ...context }) =>
  once({ name: "shared", load: () => createShared(context) });

// For each request: a function of the configuration may give another value.
const createConnect =
  ({ once = createOnce(), invokersOf = keepInvokers(), ...options }) =>
  () =>
    pipe(
      { ...options, once },
      assign({ settings: resolveSettings }),
      assign({ shared: loadShared }),
      tap(({ settings, shared }) => {
        shared.clock.isDisabled = settings.disableClockSkewCorrection;
      }),
      assign({ invokers: invokersOf }),
      toConnection,
    );

const isWithoutToken = and(
  get("token"),
  eq(({ token, input }) => input[token], undefined),
);

// The same token for all the attempts: AWS runs the operation once.
const addToken = switchCase(
  isWithoutToken,
  ({ token, input }) => ({ ...input, [token]: crypto.randomUUID() }),
  get("input"),
);

const isChecksumDefault = eq(
  get("connection.requestChecksumCalculation"),
  "WHEN_SUPPORTED",
);

const send = ({
  connection,
  command,
  input,
  signal,
  handlerOptions,
  isDefault,
  signed,
  retryHeaders,
}) =>
  connection.invoke(command.operation, input, {
    abortSignal: signal,
    composeRequest: command.composeRequest,
    handlerOptions,
    onCredentials: ({ accessKeyId }) => {
      signed.accessKeyId = accessKeyId;
    },
    retryHeaders,
    streaming: streamsOutput(command.operation),
    checksum: {
      isDefault,
      algorithms: connection.algorithms,
      compute: computeChecksum,
      encodeUpload,
    },
  });

const invoke = pipe(assign({ isDefault: isChecksumDefault }), send);

const isCancelled = and(get("signal.aborted"), not(get("error.$metadata")));

// A transport hides the error of the stream that it reads.
const streamError = pipe(
  get("input"),
  values,
  find(isIterable),
  get("errored"),
);

// The AWS SDK has the same error for all the ways to cancel a request.
const explainCancel = tryCatch(
  explainNetworkErrors(invoke),
  (error, { signal, input }) =>
    pipe(
      { error, signal, input },
      switchCase(
        isCancelled,
        abortError,
        streamError,
        streamError,
        get("error"),
      ),
      reject,
    ),
);

// The errors that a service models itself, such as ExpiredTokenException of STS, are about
// a token of the input.
const isRefused = and(
  pipe(get("error.name"), isIn(["ExpiredToken", "ExpiredTokenException"])),
  not(({ service, error }) => error.name in service.exceptions),
  get("signed.accessKeyId"),
  get("connection.credentials.invalidate"),
);

// AWS refuses the credentials: the next attempt has other ones.
const invalidateRefused = (context) =>
  tap((error) =>
    pipe(
      { ...context, error },
      when(isRefused, ({ connection, signed }) => {
        connection.credentials.invalidate(signed);
        error.$metadata = { ...error.$metadata, credentialsInvalidated: true };
      }),
    ),
  );

const explainErrors = tryCatch(
  explainCancel,
  (error, { service, connection, offset, signed }) =>
    pipe(
      error,
      markSkew({ clock: connection.clock, offset }),
      toException(service),
      invalidateRefused({ service, connection, signed }),
      reject,
    ),
);

// The offset which signs this attempt: the next one may have another.
const createSend =
  (context) =>
  ({ attempts }) =>
    pipe(
      context,
      assign({
        offset: get("connection.clock.offset"),
        signed: () => ({}),
        retryHeaders: ({ invocationId, connection }) => ({
          "amz-sdk-invocation-id": invocationId,
          "amz-sdk-request": `attempt=${attempts}; max=${connection.maxAttempts}`,
        }),
      }),
      explainErrors,
    );

// The errors of a stream which are in the model have the classes of the service.
const explainEvents =
  ({ service }) =>
  (read) =>
    tryCatch(
      explainNetworkErrors(read),
      pipe(
        when(
          isEventError,
          pipe(assign({ message: get("message") }), instantiate(service)),
        ),
        reject,
      ),
    );

// AWS recognizes the attempts of a request with the identifier.
const sendAndConvert = pipe(
  assign({ invocationId: () => crypto.randomUUID() }),
  assign({
    send: createSend,
    isStream: hasStream,
    strategy: get("connection.retryStrategy"),
    now: pipe(get("connection.clock"), correctedDate),
    convert: pipe(
      all({
        operation: get("command.operation"),
        isRaw: get("connection.isRaw"),
        algorithms: get("connection.algorithms"),
        input: get("input"),
        explain: explainEvents,
      }),
      convertOutput,
    ),
  }),
  ({ convert, ...options }) => pipe(options, withRetries, convert),
);

const run = pipe(
  assign({
    input: pipe(
      all({
        region: get("connection.region"),
        operation: get("command.operation"),
        input: pipe(get("command"), addToken),
        signal: get("signal"),
        checksumValidation: get("connection.responseChecksumValidation"),
      }),
      prepareInput,
    ),
  }),
  followRedirect(sendAndConvert),
);

// The options are the ones of the credentials: { forceRefresh: true }
const toProvider = (connect) => (name) => (options) =>
  pipe({}, connect, get(name), when(isFunction, applyTo(options)));

const settings = pipe(
  toProvider,
  all({
    region: applyTo("region"),
    maxAttempts: applyTo("maxAttempts"),
    retryMode: applyTo("retryMode"),
    retryStrategy: applyTo("retryStrategy"),
    credentials: applyTo("credentials"),
    useFipsEndpoint: applyTo("useFipsEndpoint"),
    useDualstackEndpoint: applyTo("useDualstackEndpoint"),
  }),
);

// The AWS SDK leaves the one of the code as it is: a value, or a function.
const givenMode = switchCase(get("retryMode"), pick(["retryMode"]), {});

// The configuration of a client, with the requestHandler of its service if it has one.
// As in the AWS SDK, requestHandler may be the options of this one.
const withHandler = ({ createHandler }) =>
  unless(
    or(
      get("requestHandler.handle"),
      and(get("fetch"), not(get("requestHandler"))),
      not(() => createHandler),
    ),
    assign({ requestHandler: pipe(get("requestHandler"), createHandler) }),
  );

// What all the clients extend: __Client of a service
export class Client {
  middlewareStack = createStack();
}

const createClient = (service) =>
  named({
    name: service.className + "Client",
    definition: class extends Client {
      constructor(options = {}) {
        super();
        const config = pipe(options, withHandler(service));
        this.connect = createConnect({
          ...service,
          config,
          getConfig: () => this.config,
        });
        this.config = {
          ...config,
          ...settings(this.connect),
          ...givenMode(config),
        };
      }

      // The requestHandler gets all the options, requestTimeout for example.
      send(command, handlerOptions = {}) {
        const signal = toSignal(handlerOptions.abortSignal);
        const send = (current) =>
          pipe(
            { service, command: current, signal, handlerOptions },
            assign({ connection: this.connect }),
            run,
          );
        const target = { client: this, options: handlerOptions };
        return pipe(
          command,
          switchCase(
            // The translated command carries the document middleware through the same send path.
            get("sendTo"),
            callProp("sendTo", target),
            sendWithMiddleware({
              clientName: service.className + "Client",
              stack: this.middlewareStack,
              send,
            }),
          ),
        );
      }

      destroy() {
        this.config.requestHandler?.destroy?.();
      }
    },
  });

const capitalize = pipe(callProp("trim"), callProp("toUpperCase"));

// "Elastic Load Balancing v2" => ElasticLoadBalancingV2Client
const toClassName = callProp("replace", /(^| )./g, (letter) =>
  capitalize(letter),
);

const baseExceptionName = ({ className, exceptions }) =>
  pipe(
    exceptions,
    switchCase(
      get(`${className}ServiceException`),
      `${className}SyntheticServiceException`,
      `${className}ServiceException`,
    ),
  );

// { serviceId: "SNS", exceptions: { NotFoundException: "client" }, factory, loadDefaults }
// and what is specific to a service: { retryable, createHandler, maxAttempts, baseDelay }
// => { Client, Base, exceptions }
export const createService = pipe(
  assign({ className: pipe(get("serviceId"), toClassName) }),
  assign({ Base: pipe(baseExceptionName, createBaseException) }),
  assign({
    exceptions: ({ exceptions, ...options }) =>
      pipe(
        exceptions,
        Object.entries,
        map(createException(options)),
        Object.fromEntries,
      ),
  }),
  assign({ Client: createClient }),
);

// What all the commands extend: $Command of a service
export class Command {
  middlewareStack = createStack();
}

// The operation ListTopics => the class ListTopicsCommand
// token: the field that AWS uses to recognize a request which is sent again
export const createCommand = (operation, token) =>
  named({
    name: operation.action + "Command",
    definition: class extends Command {
      operation = operation;
      token = token;

      constructor(input = {}) {
        super();
        this.input = input;
      }
    },
  });

const toMethodName = (action) => action[0].toLowerCase() + action.slice(1);

const addMethod = (Aggregate) => (Command) =>
  Object.defineProperty(
    Aggregate.prototype,
    toMethodName(Command.name.slice(0, -"Command".length)),
    {
      value(input, options) {
        return this.send(new Command(input), options);
      },
    },
  );

// SNSClient and all the commands => SNS, with a method for each operation
export const createAggregate = ({ className, Client }, commands) =>
  pipe(
    { name: className, definition: class extends Client {} },
    tap(({ definition }) => pipe(commands, forEach(addMethod(definition)))),
    named,
  );
