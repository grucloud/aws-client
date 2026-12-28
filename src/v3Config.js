import {
  all,
  applyTo,
  assign,
  callProp,
  eq,
  get,
  identity,
  isFunction,
  isString,
  not,
  or,
  pipe,
  prepend,
  reject,
  set,
  switchCase,
  tap,
  tryCatch,
  unless,
  when,
} from "riocuru";

// The configuration of a client of the AWS SDK: a value or a function for each field.
// The missing ones come from the environment, then from the files of AWS.

const explainMissing = switchCase(
  eq(get("code"), "ERR_MODULE_NOT_FOUND"),
  (cause) =>
    reject(
      new Error(
        "The v3 clients need the package @grucloud/credential-providers",
        {
          cause,
        },
      ),
    ),
  reject,
);

const readSettings = ({ config, loadDefaults, selectors, preferredFile }) =>
  pipe(
    {},
    loadDefaults,
    ({ loadConfig }) =>
      loadConfig(selectors, { profile: config.profile, preferredFile }),
    applyTo(),
  );

// Reads the environment and the files once, and again after an error. The functions of the
// code are called for each request, as the AWS SDK does.
export const createOnce =
  (state = {}) =>
  ({ name, load }) =>
    pipe(
      state,
      tryCatch(
        () => (state[name] ??= load()),
        pipe(
          tap(() => (state[name] = undefined)),
          reject,
        ),
      ),
    );

const readOnce = (read) => (context) =>
  context.once({ name: context.field, load: () => read(context) });

const isGiven = not(eq(({ config, field }) => config[field], undefined));

const setting = pipe(
  switchCase(
    isGiven,
    ({ config, field }) => config[field],
    readOnce(readSettings),
  ),
  when(isFunction, applyTo()),
);

// true, false, or undefined for another text: the next source is read
const toBoolean = (text) => pipe({ true: true, false: false }, get([text]));

const readSetting = (options) => (parameters) =>
  setting({ ...parameters, ...options });

const region = readSetting({
  field: "region",
  preferredFile: "credentials",
  selectors: {
    environmentVariableSelector: get("AWS_REGION"),
    configFileSelector: get("region"),
    default: () => reject(new Error("Region is missing")),
  },
});

const maxAttempts = pipe(
  assign({
    field: () => "maxAttempts",
    selectors: all({
      environmentVariableSelector: () => get("AWS_MAX_ATTEMPTS"),
      configFileSelector: () => get("max_attempts"),
      default: pipe(get("maxAttempts", 3), String),
    }),
  }),
  setting,
  Number,
);

const retryMode = readSetting({
  field: "retryMode",
  selectors: {
    environmentVariableSelector: get("AWS_RETRY_MODE"),
    configFileSelector: get("retry_mode"),
    default: "standard",
  },
});

// The usual credentials for the directory buckets of S3, without a session
const disableS3ExpressSessionAuth = pipe(
  readSetting({
    field: "disableS3ExpressSessionAuth",
    selectors: {
      environmentVariableSelector: get("AWS_S3_DISABLE_EXPRESS_SESSION_AUTH"),
      configFileSelector: get("s3_disable_express_session_auth"),
      default: "false",
    },
  }),
  String,
  eq("true"),
);

// The settings of the endpoints: anything but "" and false in the code, as in the AWS SDK
const booleanSetting = ({ field, name }) =>
  pipe(
    readSetting({
      field,
      selectors: {
        environmentVariableSelector: pipe(
          get("AWS_" + name.toUpperCase()),
          toBoolean,
        ),
        configFileSelector: pipe(get(name), toBoolean),
        default: false,
      },
    }),
    Boolean,
  );

const useFipsEndpoint = booleanSetting({
  field: "useFipsEndpoint",
  name: "use_fips_endpoint",
});

const useDualstackEndpoint = booleanSetting({
  field: "useDualstackEndpoint",
  name: "use_dualstack_endpoint",
});

const isFipsRegion = or(
  callProp("startsWith", "fips-"),
  callProp("endsWith", "-fips"),
);

// An old name, fips-us-east-1 or us-east-1-fips, is the region and useFipsEndpoint.
const resolveFipsRegion = when(
  pipe(get("region"), isFipsRegion),
  assign({
    region: pipe(
      get("region"),
      callProp("replace", /fips-(dkr-|prod-)?|-fips/, ""),
    ),
    useFipsEndpoint: () => true,
  }),
);

const disableClockSkewCorrection = pipe(
  readSetting({
    field: "disableClockSkewCorrection",
    selectors: {
      environmentVariableSelector: get("AWS_DISABLE_CLOCK_SKEW_CORRECTION"),
      configFileSelector: get("disable_clock_skew_correction"),
      default: "false",
    },
  }),
  String,
  eq("true"),
);

const checksumSetting = ({ field, name }) =>
  pipe(
    readSetting({
      field,
      selectors: {
        environmentVariableSelector: get("AWS_" + name.toUpperCase()),
        configFileSelector: get(name),
        default: "WHEN_SUPPORTED",
      },
    }),
    callProp("toUpperCase"),
  );

// WHEN_SUPPORTED or WHEN_REQUIRED: only when the input asks for it
const responseChecksumValidation = checksumSetting({
  field: "responseChecksumValidation",
  name: "response_checksum_validation",
});

// WHEN_SUPPORTED or WHEN_REQUIRED: only when S3 needs it, or the input asks for it
const requestChecksumCalculation = checksumSetting({
  field: "requestChecksumCalculation",
  name: "request_checksum_calculation",
});

// Without a hostname, the request would go to "undefined".
const checkHostname = unless(get("hostname"), () =>
  reject(new TypeError("Expected an endpoint with a hostname")),
);

// "https" is for "https:", and "v1" for "/v1", which must not be added to the hostname.
const fromParts = pipe(
  checkHostname,
  all({
    protocol: pipe(
      get("protocol", "https:"),
      callProp("replace", /:?\/*$/, ":"),
    ),
    hostname: get("hostname"),
    port: pipe(get("port"), switchCase(Boolean, prepend(":"), "")),
    path: pipe(
      get("path"),
      switchCase(Boolean, identity, ""),
      callProp("replace", /^\/?/, "/"),
    ),
  }),
  ({ protocol, hostname, port, path }) =>
    `${protocol}//${hostname}${port}${path}`,
);

// An endpoint of the AWS SDK: a URL, { url }, or { protocol, hostname, port, path }.
// The AWS SDK ignores its query string.
const toEndpoint = pipe(
  switchCase(
    or(isString, (value) => value instanceof URL),
    String,
    get("url"),
    pipe(get("url"), String),
    fromParts,
  ),
  callProp("replace", /[?#].*$/, ""),
);

// "CloudWatch Logs" => cloudwatch_logs
const settingName = pipe(
  get("serviceId"),
  callProp("toLowerCase"),
  callProp("replaceAll", " ", "_"),
);

// AWS_ENDPOINT_URL_SNS, AWS_ENDPOINT_URL, or endpoint_url in the files
const endpointSelectors = pipe(settingName, (name) => ({
  environmentVariableSelector: (env) =>
    env["AWS_ENDPOINT_URL_" + name.toUpperCase()] ?? env.AWS_ENDPOINT_URL,
  // eslint-disable-next-line riocuru/no-multiple-params -- The API of loadConfig.
  configFileSelector: (profile, sections) =>
    sections["services." + profile.services]?.[name + ".endpoint_url"] ??
    profile.endpoint_url,
}));

// Only the endpoint of the code is used, with ignoreConfiguredEndpointUrls: true, or this
// setting in the environment or in the profile.
const readIsIgnored = pipe(
  assign({
    selectors: () => ({
      environmentVariableSelector: pipe(
        get("AWS_IGNORE_CONFIGURED_ENDPOINT_URLS"),
        toBoolean,
      ),
      configFileSelector: pipe(
        get("ignore_configured_endpoint_urls"),
        toBoolean,
      ),
      default: false,
    }),
  }),
  readSettings,
);

const configuredEndpoint = pipe(
  set("field", "endpoint"),
  readOnce(
    pipe(
      assign({ isIgnored: readIsIgnored, selectors: endpointSelectors }),
      switchCase(get("isIgnored"), undefined, readSettings),
    ),
  ),
);

// As in the AWS SDK, "" and null are not an endpoint.
const endpoint = pipe(
  switchCase(
    get("config.endpoint"),
    pipe(get("config.endpoint"), when(isFunction, applyTo())),
    get("config.ignoreConfiguredEndpointUrls"),
    undefined,
    configuredEndpoint,
  ),
  when(Boolean, toEndpoint),
);

const defaultCredentials = ({ config, loadDefaults }) =>
  pipe({}, loadDefaults, ({ fromNodeProviderChain }) =>
    fromNodeProviderChain({ profile: config.profile }),
  );

const withLoader = assign({
  loadDefaults: ({ loadDefaults }) => tryCatch(loadDefaults, explainMissing),
});

export const resolveCredentials = switchCase(
  get("config.credentials"),
  get("config.credentials"),
  pipe(withLoader, defaultCredentials),
);

// A setting of S3 which is only in the code
const given = (name) =>
  pipe(get(["config", name]), when(isFunction, applyTo()), Boolean);

// { config, serviceId, loadDefaults, once } => { region, endpoint, maxAttempts… }
export const resolveSettings = pipe(
  withLoader,
  all({
    region,
    maxAttempts,
    retryMode,
    endpoint,
    useFipsEndpoint,
    useDualstackEndpoint,
    useAccelerateEndpoint: given("useAccelerateEndpoint"),
    forcePathStyle: given("forcePathStyle"),
    disableHostPrefix: given("disableHostPrefix"),
    // Of SQS only. In the AWS SDK, they are not functions.
    useQueueUrlAsEndpoint: get("config.useQueueUrlAsEndpoint", true),
    md5: get("config.md5"),
    isEndpointConfigured: not(get("config.endpoint")),
    disableClockSkewCorrection,
    disableS3ExpressSessionAuth: switchCase(
      eq(get("serviceId"), "S3"),
      disableS3ExpressSessionAuth,
      false,
    ),
    responseChecksumValidation,
    requestChecksumCalculation,
  }),
  resolveFipsRegion,
);
