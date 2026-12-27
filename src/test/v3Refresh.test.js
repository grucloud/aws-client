import "../../test/fakeAwsEnv.js";
import assert from "node:assert/strict";
import { describe, mock, test } from "node:test";
import {
  all,
  applyTo,
  assign,
  callProp,
  first,
  get,
  identity,
  map,
  noop,
  omit,
  pick,
  pipe,
  pluck,
  reject,
  tap,
  tryCatch,
} from "riocuru";
import * as sdkProviders from "@aws-sdk/credential-providers";
import * as sdk from "@aws-sdk/client-sns";
import * as sns from "@grucloud/aws-client-sns/v3";
import * as providers from "@grucloud/credential-providers";
import { config, expect } from "../../test/mock.js";

const FORCE = { forceRefresh: true };

const addTo = (list) => (value) => list.push(value);

// It gives a new key at each call.
const createProvider = ({ calls, expiration }) =>
  pipe(get("forceRefresh", false), addTo(calls), (count) => ({
    accessKeyId: "KEY" + count,
    secretAccessKey: "secret",
    expiration,
  }));

const keyOf = pipe(
  get("headers"),
  JSON.stringify,
  callProp("match", /Credential=(\w+)/),
  get(1),
);

// It keeps the keys which sign.
const createHandler = ({ used }) => ({
  handle: pipe(keyOf, addTo(used), () => reject(new Error("not sent"))),
});

const createClient = ({ library, credentials, requestHandler }) =>
  new library.SNSClient({
    region: config.region,
    maxAttempts: 1,
    credentials,
    requestHandler,
  });

const createContext = pipe(
  assign({ calls: () => [], used: () => [], ids: () => [] }),
  assign({ credentials: createProvider, requestHandler: createHandler }),
  assign({ client: createClient }),
);

const send = tap(
  tryCatch(
    ({ client, library }) => client.send(new library.ListTopicsCommand({})),
    noop,
  ),
);

const read = (options) =>
  tap(({ client, ids }) =>
    pipe(options, client.config.credentials, ({ accessKeyId }) =>
      ids.push(accessKeyId),
    ),
  );

const scenario = pipe(
  createContext,
  send,
  read(),
  read(FORCE),
  send,
  // Two at the same time share one call.
  tap(all([read(FORCE), read(FORCE)])),
  read(),
  send,
  pick(["calls", "used", "ids"]),
);

const sameScenario = (expiration) =>
  pipe(
    [sns, sdk],
    map((library) => scenario({ library, expiration })),
    tap(([ours, theirs]) => assert.deepEqual(ours, theirs)),
    first,
    expect({
      calls: [false, true, true],
      used: ["KEY1", "KEY2", "KEY3"],
      ids: ["KEY1", "KEY2", "KEY3", "KEY3", "KEY3"],
    }),
  );

const setKey = (key) => tap(() => (process.env.AWS_ACCESS_KEY_ID = key));

const readKeys = pipe(
  all({ provider: identity, before: applyTo() }),
  setKey("CHANGED"),
  assign({ kept: ({ provider }) => provider() }),
  assign({ forced: ({ provider }) => provider(FORCE) }),
  assign({ after: ({ provider }) => provider() }),
  setKey("ENVIRONMENT"),
  omit(["provider"]),
  pluck("accessKeyId"),
);

const KEYS = {
  before: "ENVIRONMENT",
  kept: "ENVIRONMENT",
  forced: "CHANGED",
  after: "CHANGED",
};

const PROVIDERS = [
  () => providers.fromNodeProviderChain(),
  () => sdkProviders.fromNodeProviderChain(),
  () => new sns.SNSClient({ region: config.region }).config.credentials,
];

const offline = () => reject(new Error("offline"));

const clientOf = (credentials) => new sns.SNSClient({ ...config, credentials });

const LOADED = { load: mock.fn(() => config.credentials) };

describe("forceRefresh, as with the AWS SDK", () => {
  test("loads again permanent credentials", () => sameScenario());

  test("loads again credentials which are still valid", () =>
    sameScenario(new Date(Date.now() + 3600e3)));

  test("reads again the default credentials", () =>
    pipe(
      PROVIDERS,
      map.series(pipe(applyTo(), readKeys)),
      expect([KEYS, KEYS, KEYS]),
    ));

  test("gives the credentials of the configuration", () =>
    pipe(
      config,
      (options) => new sns.SNSClient(options),
      ({ config }) => config.credentials(FORCE),
      expect(config.credentials),
    ));

  test("keeps the credentials when the provider fails", () =>
    pipe(
      LOADED,
      assign({ client: pipe(get("load"), clientOf) }),
      tap(({ client }) => client.config.credentials()),
      tap(({ load }) => load.mock.mockImplementation(offline)),
      tap(({ client }) =>
        assert.rejects(client.config.credentials(FORCE), {
          message: "offline",
        }),
      ),
      ({ client }) => client.config.credentials(),
      expect(config.credentials),
    ));
});
