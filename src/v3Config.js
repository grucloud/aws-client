import {
  all,
  and,
  applyTo,
  assign,
  callProp,
  eq,
  get,
  isFunction,
  isString,
  not,
  or,
  pipe,
  reject,
  switchCase,
  tryCatch,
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

const readSettings = ({ config, loadDefaults, selectors }) =>
  pipe(
    {},
    loadDefaults,
    ({ loadConfig }) => loadConfig(selectors, { profile: config.profile }),
    applyTo(),
  );

const isGiven = not(eq(({ config, field }) => config[field], undefined));

const setting = pipe(
  switchCase(isGiven, ({ config, field }) => config[field], readSettings),
  when(isFunction, applyTo()),
);

const readSetting = (options) => (parameters) =>
  setting({ ...parameters, ...options });

const region = readSetting({
  field: "region",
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

// An endpoint of the AWS SDK: a URL, { url }, or { protocol, hostname, port }
const toOrigin = switchCase(
  or(isString, (value) => value instanceof URL),
  String,
  get("url"),
  pipe(get("url"), String),
  ({ protocol = "https:", hostname, port = "" }) =>
    `${protocol}//${hostname}:${port}`,
);

// AWS_ENDPOINT_URL_SNS, AWS_ENDPOINT_URL, or endpoint_url in the files
const endpointSelectors = ({ serviceId }) => ({
  environmentVariableSelector: (env) =>
    env["AWS_ENDPOINT_URL_" + serviceId.toUpperCase()] ?? env.AWS_ENDPOINT_URL,
  // eslint-disable-next-line riocuru/no-multiple-params -- The API of loadConfig.
  configFileSelector: (profile, sections) =>
    sections["services." + profile.services]?.[
      serviceId.toLowerCase() + ".endpoint_url"
    ] ?? profile.endpoint_url,
});

const isIgnored = and(
  eq(() => process.env.AWS_IGNORE_CONFIGURED_ENDPOINT_URLS, "true"),
  eq(get("config.endpoint"), undefined),
);

const endpoint = switchCase(
  isIgnored,
  undefined,
  pipe(
    assign({ field: () => "endpoint", selectors: endpointSelectors }),
    setting,
    when(Boolean, toOrigin),
  ),
);

const defaultCredentials = ({ config, loadDefaults }) =>
  pipe({}, loadDefaults, ({ fromNodeProviderChain }) =>
    fromNodeProviderChain({ profile: config.profile }),
  );

const credentials = switchCase(
  get("config.credentials"),
  get("config.credentials"),
  defaultCredentials,
);

// { config, serviceId, loadDefaults } => { region, credentials, endpoint, maxAttempts… }
export const resolveConfig = pipe(
  assign({
    loadDefaults: ({ loadDefaults }) => tryCatch(loadDefaults, explainMissing),
  }),
  all({
    region,
    credentials,
    maxAttempts,
    endpoint,
    disableClockSkewCorrection,
    responseChecksumValidation,
    requestChecksumCalculation,
  }),
);
