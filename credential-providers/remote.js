import { setTimeout as wait } from "node:timers/promises";
import {
  all,
  and,
  assign,
  callProp,
  eq,
  first,
  get,
  identity,
  isEmpty,
  isIn,
  isString,
  last,
  not,
  objOf,
  omit,
  or,
  pick,
  pipe,
  prepend,
  reject,
  switchCase,
  tap,
  tryCatch,
  unless,
  when,
} from "riocuru";
import { loadConfig } from "@grucloud/node-config-provider";
import { fail, failWith } from "./fail.js";
import { env, firstOf } from "./firstOf.js";
import { readToken } from "./tokenFile.js";

// The role of a container of ECS or EKS, and the role of an EC2 instance.

const waitBefore = tap(pipe(get("delay"), wait));

// An error is tried again, maxRetries times.
const withRetries = (read) =>
  tryCatch(
    read,
    switchCase(
      (...[, { maxRetries }]) => maxRetries,
      (...[, context]) =>
        pipe(
          context,
          waitBefore,
          assign({ maxRetries: ({ maxRetries }) => maxRetries - 1 }),
          withRetries(read),
        ),
      reject,
    ),
  );

const parseUrl = (name) =>
  tryCatch(
    (address) => new URL(address),
    fail(() => `The address of ${name} is not valid.`),
  );

// The hosts which receive the token without TLS, as in the AWS SDK: the ones of ECS and EKS.
const HOSTS = [
  "169.254.170.2",
  "169.254.170.23",
  "[fd00:ec2::23]",
  "localhost",
  "[::1]",
];

const isLoopback = ({ hostname }) => /^127\.\d+\.\d+\.\d+$/.test(hostname);

const isTrusted = or(
  eq(get("protocol"), "https:"),
  pipe(get("hostname"), isIn(HOSTS)),
  isLoopback,
);

const RELATIVE_URI = env("AWS_CONTAINER_CREDENTIALS_RELATIVE_URI");

export const hasContainer = or(
  RELATIVE_URI,
  env("AWS_CONTAINER_CREDENTIALS_FULL_URI"),
);

const relativeUri = firstOf([
  get("awsContainerCredentialsRelativeUri"),
  RELATIVE_URI,
]);

const fullUri = firstOf([
  get("awsContainerCredentialsFullUri"),
  env("AWS_CONTAINER_CREDENTIALS_FULL_URI"),
]);

const containerUrl = pipe(
  switchCase(
    relativeUri,
    pipe(relativeUri, prepend("http://169.254.170.2")),
    fullUri,
  ),
  parseUrl("the container credentials"),
);

const checkUrl = tap(
  switchCase(
    isTrusted,
    undefined,
    fail(
      ({ host }) =>
        `The container credentials cannot come from ${host}: use HTTPS, or the address of ECS or EKS.`,
    ),
  ),
);

const tokenFile = firstOf([
  get("options.awsContainerAuthorizationTokenFile"),
  env("AWS_CONTAINER_AUTHORIZATION_TOKEN_FILE"),
]);

const isToken = callProp("match", /^[ -~]*$/);

const containerToken = pipe(
  switchCase(
    tokenFile,
    pipe(tokenFile, readToken),
    firstOf([
      get("options.awsContainerAuthorizationToken"),
      env("AWS_CONTAINER_AUTHORIZATION_TOKEN"),
    ]),
  ),
  when(Boolean, callProp("trim")),
  // fetch would show it in its error.
  unless(
    or(isEmpty, isToken),
    fail(() => "The token of the container has an invalid character."),
  ),
);

const containerHeaders = pipe(
  containerToken,
  switchCase(Boolean, objOf("authorization"), () => ({})),
);

const failStatus = (from) => (response) =>
  pipe(
    response,
    tryCatch(
      fail(({ status }) => `${from} answered with HTTP ${status}.`),
      pipe(
        tap((error) => {
          error.statusCode = response.status;
        }),
        reject,
      ),
    ),
  );

// The errors do not show the answer, which can hold secrets.
const send = ({ from, timeout, url, method, headers }) =>
  pipe(
    url,
    tryCatch(
      (url) =>
        fetch(url, {
          method,
          headers,
          redirect: "error",
          signal: AbortSignal.timeout(timeout),
        }),
      fail(({ message }) => `No answer from ${from}: ${message}`),
    ),
    switchCase(get("ok"), callProp("text"), failStatus(from)),
  );

const parse = tryCatch(
  JSON.parse,
  fail(() => "The role returned invalid JSON."),
);

const FIELDS = ["AccessKeyId", "SecretAccessKey", "Token", "Expiration"];

const isComplete = (role) => FIELDS.every((name) => isString(role?.[name]));

const toCredentials = pipe(
  parse,
  switchCase(
    isComplete,
    all({
      accessKeyId: get("AccessKeyId"),
      secretAccessKey: get("SecretAccessKey"),
      sessionToken: get("Token"),
      expiration: ({ Expiration }) => new Date(Expiration),
      accountId: get("AccountId"),
    }),
    fail(() => "The role returned invalid credentials."),
  ),
);

const TIMEOUT = 1e3;

const hasDate = pipe(get("expiration"), Number, not(Number.isNaN));

const readContainer = pipe(
  assign({ headers: containerHeaders }),
  send,
  toCredentials,
  unless(
    hasDate,
    fail(() => "The role returned an invalid expiration."),
  ),
  // As in the AWS SDK, only an EC2 instance gives its account.
  omit(["accountId"]),
);

// options: timeout, maxRetries, and what replaces the variables, as in the AWS SDK
export const fromContainer = switchCase(
  not(or(relativeUri, fullUri)),
  fail(
    () =>
      "No HTTP credential provider host provided.\nSet AWS_CONTAINER_CREDENTIALS_FULL_URI or AWS_CONTAINER_CREDENTIALS_RELATIVE_URI.",
  ),
  pipe(
    all({
      options: identity,
      url: pipe(containerUrl, checkUrl),
      from: () => "the container credentials",
      timeout: get("timeout", TIMEOUT),
      delay: get("timeout", TIMEOUT),
      maxRetries: get("maxRetries", 3),
    }),
    withRetries(readContainer),
  ),
);

// The variable, then the setting of the profile
const setting = ({ variable, name }) =>
  pipe(pick(["profile", "filepath", "configFilepath"]), (files) =>
    loadConfig(
      {
        environmentVariableSelector: get(variable),
        configFileSelector: get(name),
        default: "",
      },
      files,
    )(),
  );

// Outside of EC2, nothing answers at these addresses.
const ADDRESSES = {
  "": "http://169.254.169.254",
  IPv4: "http://169.254.169.254",
  IPv6: "http://[fd00:ec2::254]",
};

const addressOfMode = pipe(
  setting({
    variable: "AWS_EC2_METADATA_SERVICE_ENDPOINT_MODE",
    name: "ec2_metadata_service_endpoint_mode",
  }),
  (mode) => pipe(ADDRESSES, get([mode])),
  unless(
    Boolean,
    fail(() => "The endpoint mode of the EC2 metadata is IPv4 or IPv6."),
  ),
);

const metadataAddress = pipe(
  all([
    setting({
      variable: "AWS_EC2_METADATA_SERVICE_ENDPOINT",
      name: "ec2_metadata_service_endpoint",
    }),
    identity,
  ]),
  switchCase(first, first, pipe(last, addressOfMode)),
  parseUrl("the EC2 metadata"),
);

const requestMetadata = ({ base, path, ...request }) =>
  send({
    ...request,
    from: "the metadata of the EC2 instance",
    url: new URL(path, base),
  });

const isSet = and(Boolean, not(eq("false")));

const isV1Disabled = or(
  get("options.ec2MetadataV1Disabled"),
  pipe(
    get("options"),
    setting({
      variable: "AWS_EC2_METADATA_V1_DISABLED",
      name: "ec2_metadata_v1_disabled",
    }),
    isSet,
  ),
);

const failV1 = failWith({ name: "InstanceMetadataV1FallbackError" })(
  () =>
    "AWS EC2 Metadata v1 fallback has been blocked by AWS SDK configuration.",
);

// Without a token, the instance is read with IMDSv1, as the AWS SDK does. The answer with a
// token does not reach a container behind one more hop, for example.
const withoutToken = switchCase(
  pipe(first, eq(get("statusCode"), 400)),
  pipe(first, reject),
  pipe(last, isV1Disabled),
  failV1,
  () => ({}),
);

const metadataHeaders = tryCatch(
  pipe(
    ({ base, timeout }) => ({
      base,
      timeout,
      path: "/latest/api/token",
      method: "PUT",
      headers: { "x-aws-ec2-metadata-token-ttl-seconds": "21600" },
    }),
    requestMetadata,
    objOf("x-aws-ec2-metadata-token"),
  ),
  (...args) => withoutToken(args),
);

const readMetadata = withRetries(requestMetadata);

const ROLE = "/latest/meta-data/iam/security-credentials/";

const isDisabled = pipe(env("AWS_EC2_METADATA_DISABLED"), isSet);

// options: timeout, maxRetries and ec2MetadataV1Disabled, as in the AWS SDK
export const fromInstance = switchCase(
  isDisabled,
  fail(() => "AWS_EC2_METADATA_DISABLED is set."),
  pipe(
    all({
      options: identity,
      base: metadataAddress,
      timeout: get("timeout", TIMEOUT),
      maxRetries: get("maxRetries", 0),
      path: () => ROLE,
    }),
    assign({ headers: metadataHeaders }),
    assign({ path: pipe(readMetadata, callProp("trim"), prepend(ROLE)) }),
    withRetries(pipe(requestMetadata, toCredentials)),
    unless(get("accountId"), omit(["accountId"])),
  ),
);
