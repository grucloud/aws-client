import { readFile } from "node:fs/promises";
import {
  pipe,
  all,
  assign,
  callProp,
  eq,
  get,
  isIn,
  not,
  objOf,
  or,
  switchCase,
  tap,
  tryCatch,
} from "riocuru";
import { fail } from "./fail.js";

// The role of a container of ECS or EKS, and the role of an EC2 instance.

const readText = (encoding) => (file) => readFile(file, encoding);

const env = (name) => () => process.env[name];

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

const isRelative = env("AWS_CONTAINER_CREDENTIALS_RELATIVE_URI");

export const hasContainer = or(
  isRelative,
  env("AWS_CONTAINER_CREDENTIALS_FULL_URI"),
);

const containerUrl = switchCase(
  isRelative,
  pipe(isRelative, (path) => new URL("http://169.254.170.2" + path)),
  pipe(
    env("AWS_CONTAINER_CREDENTIALS_FULL_URI"),
    (address) => new URL(address),
  ),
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

const TOKEN_FILE = env("AWS_CONTAINER_AUTHORIZATION_TOKEN_FILE");

const containerToken = switchCase(
  TOKEN_FILE,
  pipe(TOKEN_FILE, readText("utf8"), callProp("trim")),
  env("AWS_CONTAINER_AUTHORIZATION_TOKEN"),
);

const containerHeaders = pipe(
  containerToken,
  switchCase(Boolean, objOf("authorization"), () => ({})),
);

// The errors do not show the answer, which can hold secrets.
const send = ({ from, read, timeout, url, ...request }) =>
  pipe(
    url,
    tryCatch(
      (url) =>
        fetch(url, {
          ...request,
          redirect: "error",
          signal: AbortSignal.timeout(timeout),
        }),
      fail(({ message }) => `No answer from ${from}: ${message}`),
    ),
    switchCase(
      get("ok"),
      callProp(read),
      fail(({ status }) => `${from} answered with HTTP ${status}.`),
    ),
  );

const toCredentials = switchCase(
  or(not(get("AccessKeyId")), not(get("SecretAccessKey"))),
  fail(() => "The role returned invalid credentials."),
  all({
    accessKeyId: get("AccessKeyId"),
    secretAccessKey: get("SecretAccessKey"),
    sessionToken: get("Token"),
    expiration: ({ Expiration }) => new Date(Expiration),
  }),
);

export const fromContainer = switchCase(
  not(hasContainer),
  fail(() => "Unable to find the role of the container."),
  pipe(
    all({
      url: pipe(containerUrl, checkUrl),
      headers: containerHeaders,
      from: () => "the container credentials",
      read: () => "json",
      timeout: () => 5e3,
    }),
    send,
    toCredentials,
  ),
);

// Outside of EC2, nothing answers at this address.
const metadataAddress = () =>
  process.env.AWS_EC2_METADATA_SERVICE_ENDPOINT ?? "http://169.254.169.254";

const METADATA = {
  from: "the metadata of the EC2 instance",
  read: "text",
  timeout: 1e3,
};

const toUrl = (path) => pipe(metadataAddress, (base) => new URL(path, base))();

const readToken = () =>
  send({
    ...METADATA,
    url: toUrl("/latest/api/token"),
    method: "PUT",
    headers: { "x-aws-ec2-metadata-token-ttl-seconds": "21600" },
  });

const ROLE = "/latest/meta-data/iam/security-credentials/";

const readMetadata = ({ token, path }) =>
  send({
    ...METADATA,
    url: toUrl(path),
    headers: { "x-aws-ec2-metadata-token": token },
  });

const isDisabled = pipe(env("AWS_EC2_METADATA_DISABLED"), eq("true"));

export const fromInstance = switchCase(
  isDisabled,
  fail(() => "AWS_EC2_METADATA_DISABLED is set."),
  pipe(
    all({ token: readToken, path: () => ROLE }),
    assign({ role: readMetadata }),
    ({ token, role }) => ({ token, path: ROLE + role.trim() }),
    readMetadata,
    JSON.parse,
    toCredentials,
  ),
);
