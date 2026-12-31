import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import { join } from "node:path";
import { after, beforeEach, describe, test } from "node:test";
import {
  applyTo,
  first,
  forEach,
  get,
  map,
  pick,
  pipe,
  prepend,
  switchCase,
  tap,
} from "riocuru";
import * as sdk from "@aws-sdk/credential-providers";
import { fromIni, fromNodeProviderChain } from "@grucloud/credential-providers";
import { files, setEnv } from "../../test/fakeAwsEnv.js";

// In its own file: the environment is the one of the process.

const VARIABLES = [
  "AWS_ACCESS_KEY_ID",
  "AWS_ACCOUNT_ID",
  "AWS_CONTAINER_AUTHORIZATION_TOKEN",
  "AWS_CONTAINER_AUTHORIZATION_TOKEN_FILE",
  "AWS_CONTAINER_CREDENTIALS_FULL_URI",
  "AWS_CONTAINER_CREDENTIALS_RELATIVE_URI",
  "AWS_CREDENTIAL_SCOPE",
  "AWS_EC2_METADATA_DISABLED",
  "AWS_EC2_METADATA_SERVICE_ENDPOINT",
  "AWS_EC2_METADATA_SERVICE_ENDPOINT_MODE",
  "AWS_EC2_METADATA_V1_DISABLED",
  "AWS_PROFILE",
  "AWS_ROLE_ARN",
  "AWS_ROLE_SESSION_NAME",
  "AWS_SECRET_ACCESS_KEY",
  "AWS_SESSION_TOKEN",
  "AWS_WEB_IDENTITY_TOKEN_FILE",
];

const expect = (expected) => (value) => assert.deepEqual(value, expected);

const role = (AccessKeyId) =>
  JSON.stringify({
    Code: "Success",
    AccessKeyId,
    SecretAccessKey: "s",
    Token: "t",
    Expiration: "2099-01-01T00:00:00Z",
  });

const ROLES = "/latest/meta-data/iam/security-credentials/";

// The answers of ECS, EKS and EC2
const ANSWERS = {
  "GET /ecs": pipe(() => "CONTAINER", role),
  "GET /eks": pipe(get("headers.authorization"), prepend("POD"), role),
  "GET /invalid": () => "{}",
  "PUT /latest/api/token": () => "metadata-token",
  [`GET ${ROLES}`]: () => "my-role",
  [`GET ${ROLES}my-role`]: pipe(
    get(["headers", "x-aws-ec2-metadata-token"]),
    prepend("INSTANCE-"),
    role,
  ),
};

const endWith = (response) => (body) => response.end(body);

const reply = switchCase(
  get("answer"),
  ({ request, response, answer }) => pipe(request, answer, endWith(response)),
  ({ response }) => response.writeHead(404).end(),
);

const onRequest = (...[request, response]) =>
  pipe(
    ANSWERS,
    get([`${request.method} ${request.url}`]),
    (answer) => ({ request, response, answer }),
    reply,
  );

const server = createServer(onRequest).listen(0, "127.0.0.1");
// eslint-disable-next-line riocuru/no-imperative-control-flow -- The tests need its port.
await once(server, "listening");

const url = `http://127.0.0.1:${server.address().port}`;

after(() => server.close());

beforeEach(() =>
  pipe(
    VARIABLES,
    forEach((name) => Reflect.deleteProperty(process.env, name)),
  ),
);

// EC2 is the server, unless the test gives another address.
const useEnv = (variables) =>
  setEnv({ AWS_EC2_METADATA_SERVICE_ENDPOINT: url, ...variables });

const call = applyTo();

const keyOf = ({ variables, options }) =>
  pipe(
    variables,
    useEnv,
    () => options,
    fromNodeProviderChain,
    call,
    get("accessKeyId"),
  );

const keys = { AWS_ACCESS_KEY_ID: "KEY", AWS_SECRET_ACCESS_KEY: "s" };

const container = (path) => ({
  AWS_CONTAINER_CREDENTIALS_FULL_URI: `${url}${path}`,
});

const ecs = container("/ecs");
const eks = container("/eks");

const tokenFile = join(import.meta.dirname, "token.txt");

const pod = {
  AWS_WEB_IDENTITY_TOKEN_FILE: tokenFile,
  AWS_ROLE_ARN: "role",
};

const roleAssumerWithWebIdentity = ({ RoleArn, WebIdentityToken }) => ({
  accessKeyId: RoleArn + WebIdentityToken.trim(),
});

const profile = (name) => ({ ...files, profile: name });

const sources = [
  ["the variables come first", { ...keys, ...pod, ...ecs }, {}, "KEY"],
  ["a profile, before the variables", keys, profile("static"), "STATIC"],
  ["a profile, before the container", ecs, profile("static"), "STATIC"],
  ["an unknown profile is skipped", ecs, profile("nobody"), "CONTAINER"],
  [
    "a service account of EKS, before the container",
    { ...pod, ...ecs },
    { roleAssumerWithWebIdentity },
    "role-file-token",
  ],
  ["a container of ECS", ecs, {}, "CONTAINER"],
  [
    "a pod of EKS, with a token",
    { ...eks, AWS_CONTAINER_AUTHORIZATION_TOKEN: "-token" },
    {},
    "POD-token",
  ],
  [
    "a pod of EKS, with the file of a token",
    { ...eks, AWS_CONTAINER_AUTHORIZATION_TOKEN_FILE: tokenFile },
    {},
    "POD-file-token",
  ],
  ["an EC2 instance", {}, undefined, "INSTANCE-metadata-token"],
];

describe("the first source found", () =>
  pipe(
    sources,
    forEach(([name, variables, options, key]) =>
      test(name, () => pipe({ variables, options }, keyOf, expect(key))),
    ),
  ));

const ONCE = { maxRetries: 0 };

const failures = [
  [
    "a profile for a container, outside of it",
    {},
    { ...profile("container"), roleAssumerWithWebIdentity },
    /No HTTP credential provider host provided/,
  ],
  [
    "a profile which fails is not skipped",
    ecs,
    profile("process-fails"),
    /credential_process failed/,
  ],
  ["a container without credentials", container("/none"), ONCE, /HTTP 404/],
  ["an invalid answer", container("/invalid"), ONCE, /invalid credentials/],
  [
    "an address which is not the one of AWS",
    { AWS_CONTAINER_CREDENTIALS_FULL_URI: "http://example.com/role" },
    {},
    /cannot come from example\.com/,
  ],
  [
    "EC2 is disabled",
    { AWS_EC2_METADATA_DISABLED: "true" },
    {},
    /Could not load credentials: .*AWS_EC2_METADATA_DISABLED/,
  ],
  [
    "no EC2 instance",
    { AWS_EC2_METADATA_SERVICE_ENDPOINT: "http://127.0.0.1:1" },
    {},
    /no EC2 instance\. No answer from the metadata/,
  ],
];

describe("an error", () =>
  pipe(
    failures,
    forEach(([name, variables, options, message]) =>
      test(name, () =>
        assert.rejects(() => keyOf({ variables, options }), {
          name: "CredentialsProviderError",
          message,
        }),
      ),
    ),
  ));

const addresses = [
  [
    "ECS",
    { AWS_CONTAINER_CREDENTIALS_RELATIVE_URI: "/v2/credentials/1" },
    "http://169.254.170.2/v2/credentials/1",
  ],
  ["EC2", {}, "http://169.254.169.254/latest/api/token"],
  [
    "EC2 with IPv6",
    { AWS_EC2_METADATA_SERVICE_ENDPOINT_MODE: "IPv6" },
    "http://[fd00:ec2::254]/latest/api/token",
  ],
];

const noAnswer = () => Promise.reject(new TypeError("fetch failed"));

const firstUrl = pipe(
  get("mock.calls"),
  first,
  get("arguments"),
  first,
  String,
);

describe("the usual address", () =>
  pipe(
    addresses,
    forEach(([name, variables, address]) =>
      test(name, (t) =>
        pipe(
          variables,
          tap(setEnv),
          () => t.mock.method(globalThis, "fetch", noAnswer),
          tap(() =>
            assert.rejects(fromNodeProviderChain(ONCE), /fetch failed/),
          ),
          firstUrl,
          expect(address),
        ),
      ),
    ),
  ));

const roleAssumer = ({ accessKeyId }) => ({ accessKeyId: `OF-${accessKeyId}` });

const credentialSources = [
  ["container", "OF-CONTAINER"],
  ["instance", "OF-INSTANCE-metadata-token"],
];

describe("credential_source of fromIni", () =>
  pipe(
    credentialSources,
    forEach(([name, key]) =>
      test(name, () =>
        pipe(
          ecs,
          useEnv,
          () => ({ ...profile(name), roleAssumer }),
          fromIni,
          call,
          get("accessKeyId"),
          expect(key),
        ),
      ),
    ),
  ));

const chains = [fromNodeProviderChain, sdk.fromNodeProviderChain];

const credentialsOf = (chain) =>
  pipe(
    {},
    chain,
    call,
    pick([
      "accessKeyId",
      "secretAccessKey",
      "sessionToken",
      "expiration",
      "accountId",
      "credentialScope",
    ]),
  );

const comparisons = [
  ["the variables", keys],
  [
    "the variables, with a scope and an account",
    {
      ...keys,
      AWS_ACCOUNT_ID: "123456789012",
      AWS_CREDENTIAL_SCOPE: "us-west-2",
    },
  ],
  ["a container", ecs],
  ["an EC2 instance", {}],
];

describe("the same credentials as the AWS SDK", () =>
  pipe(
    comparisons,
    forEach(([name, variables]) =>
      test(name, () =>
        pipe(
          variables,
          useEnv,
          () => chains,
          map(credentialsOf),
          ([ours, theirs]) => assert.deepEqual(ours, theirs),
        ),
      ),
    ),
  ));
