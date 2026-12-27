import { files } from "../../test/fakeAwsEnv.js";
import assert from "node:assert/strict";
import { test } from "node:test";
import { Readable } from "node:stream";
import {
  assign,
  callProp,
  get,
  isIn,
  map,
  noop,
  pick,
  pipe,
  prepend,
  switchCase,
  tap,
  tryCatch,
} from "riocuru";
import * as sdkProviders from "@aws-sdk/credential-providers";
import * as sdkSns from "@aws-sdk/client-sns";
import * as sdkSts from "@aws-sdk/client-sts";
import * as sns from "@grucloud/aws-client-sns/v3";
import * as sts from "@grucloud/aws-client-sts/v3";
import * as providers from "@grucloud/credential-providers";

// AWS refuses credentials before their expiration: the role was changed, or its sessions revoked.

const inOneHour = () => new Date(Date.now() + 3600e3);

const toCredentials = (accessKeyId) => ({
  accessKeyId,
  secretAccessKey: "secret",
  sessionToken: "session",
  expiration: inOneHour(),
});

const addTo = (list) => (value) => list.push(value);

const sendWith = (sender) => (command) => sender.send(command);

// Each call gives another key: KEY1, KEY2… The AWS SDK needs a promise.
const createSource = ({ loaded }) =>
  pipe(
    () => "",
    addTo(loaded),
    prepend("KEY"),
    toCredentials,
    (credentials) => Promise.resolve(credentials),
  );

const role =
  (name) =>
  ({ library, source }) =>
    library.providers[name]({ ...files, profile: "role", roleAssumer: source });

const plain = get("source");

const profile =
  (name) =>
  ({ library }) =>
    library.providers.fromIni({ ...files, profile: name });

const LIBRARIES = [
  { sns, sts, providers },
  { sns: sdkSns, sts: sdkSts, providers: sdkProviders },
];

const SNS = { service: "sns", client: "SNSClient", action: "ListTopics" };

const STS = {
  service: "sts",
  client: "STSClient",
  action: "GetCallerIdentity",
};

const CASES = [
  {
    ...SNS,
    name: "a role is assumed again",
    credentials: role("fromIni"),
    expected: {
      used: ["KEY1", "KEY2", "KEY2"],
      errors: [undefined, undefined],
    },
  },
  {
    ...SNS,
    name: "a role of the default chain is assumed again",
    code: "ExpiredTokenException",
    credentials: role("fromNodeProviderChain"),
    expected: {
      used: ["KEY1", "KEY2", "KEY2"],
      errors: [undefined, undefined],
    },
  },
  {
    ...SNS,
    name: "with one attempt, the next request has other credentials",
    maxAttempts: 1,
    credentials: role("fromIni"),
    expected: { used: ["KEY1", "KEY2"], errors: ["ExpiredToken", undefined] },
  },
  {
    ...SNS,
    name: "a function without invalidate is not called again",
    credentials: plain,
    expected: {
      used: ["KEY1", "KEY1"],
      errors: ["ExpiredToken", "ExpiredToken"],
    },
  },
  {
    ...SNS,
    name: "the keys of a profile are not read again",
    refused: ["STATIC"],
    credentials: profile("static"),
    expected: {
      used: ["STATIC", "STATIC"],
      errors: ["ExpiredToken", "ExpiredToken"],
    },
  },
  {
    ...SNS,
    name: "another error does not change the credentials",
    code: "AccessDenied",
    credentials: role("fromIni"),
    expected: {
      used: ["KEY1", "KEY1"],
      errors: ["AccessDenied", "AccessDenied"],
    },
  },
  {
    ...STS,
    name: "an error of the model is about another token",
    code: "ExpiredTokenException",
    credentials: role("fromIni"),
    expected: {
      used: ["KEY1", "KEY1"],
      errors: ["ExpiredTokenException", "ExpiredTokenException"],
    },
  },
];

const keyOf = pipe(
  get("headers.authorization"),
  callProp("match", /Credential=(\w+)/),
  get(1),
);

const answerOf = ({ refused, code, action }) =>
  switchCase(
    isIn(refused),
    () => ({
      statusCode: 403,
      body: `<ErrorResponse><Error><Code>${code}</Code></Error></ErrorResponse>`,
    }),
    () => ({ statusCode: 200, body: `<${action}Response/>` }),
  );

const toResponse = ({ statusCode, body }) => ({
  response: {
    statusCode,
    headers: { "retry-after": "0" },
    body: Readable.from([Buffer.from(body)]),
  },
});

const createHandler = ({ used, ...context }) => ({
  handle: pipe(keyOf, tap(addTo(used)), answerOf(context), toResponse),
});

const createClient = ({
  library,
  service,
  client,
  credentials,
  source,
  maxAttempts,
  ...context
}) =>
  new library[service][client]({
    region: "us-east-1",
    maxAttempts,
    credentials: credentials({ library, source }),
    requestHandler: createHandler(context),
  });

// The name of the error, or undefined
const send = tryCatch(
  ({ library, service, action, sender }) =>
    pipe(
      {},
      (input) => new library[service][action + "Command"](input),
      sendWith(sender),
      noop,
    ),
  get("name"),
);

const observe = (options) => (library) =>
  pipe(
    {
      refused: ["KEY1"],
      code: "ExpiredToken",
      used: [],
      loaded: [],
      ...options,
      library,
    },
    assign({ source: createSource }),
    assign({ sender: createClient }),
    assign({
      errors: (context) => pipe([context, context], map.series(send)),
    }),
    pick(["used", "errors"]),
  );

const compare = ({ expected, ...options }) =>
  pipe(LIBRARIES, map(observe(options)), (results) =>
    assert.deepEqual(results, [expected, expected]),
  );

CASES.forEach((options) =>
  test(`refused credentials: ${options.name}`, () => compare(options)),
);
