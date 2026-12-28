import "../../test/fakeAwsEnv.js";
import test from "node:test";
import assert from "node:assert/strict";
import {
  applyTo,
  filterOut,
  forEach,
  isIn,
  keys,
  map,
  pick,
  pipe,
  tap,
  tryCatch,
} from "riocuru";
import * as sdk from "@aws-sdk/credential-providers";
import * as own from "@grucloud/credential-providers";

// The chains of providers, compared with the ones of the AWS SDK

const same = ([actual, expected]) => assert.deepEqual(actual, expected);

const LIBRARIES = [own, sdk];

const failWith = (properties) => () =>
  Promise.reject(Object.assign(new Error("failed"), properties));

const skipped = failWith({ tryNextLink: true });

const stopped = failWith({ tryNextLink: false });

// The credentials tell what the provider received.
const give = (properties) =>
  Promise.resolve({ accessKeyId: "A", ...properties });

const CHAINS = [
  [give],
  [skipped, give],
  [stopped, give],
  [failWith({}), give],
  [skipped, failWith({ code: "last", tryNextLink: true })],
  [],
];

const FIELDS = ["accessKeyId", "region", "message", "code", "tryNextLink"];

const outcome = tryCatch(
  pipe(applyTo({ region: "eu-west-1" }), pick(FIELDS)),
  pick(["name", ...FIELDS]),
);

const compareChains = (name) => () =>
  pipe(
    CHAINS,
    forEach((providers) =>
      pipe(
        LIBRARIES,
        map(pipe((library) => library[name](...providers), outcome)),
        same,
      ),
    ),
  );

test("propertyProviderChain", compareChains("propertyProviderChain"));

test("createCredentialChain", compareChains("createCredentialChain"));

const nowhere = { profile: "nowhere" };

const createChain = ({ createCredentialChain, ...library }) =>
  createCredentialChain(
    library.fromProcess(nowhere),
    library.fromIni(nowhere),
    library.fromSSO(nowhere),
    library.fromTokenFile(),
    library.fromHttp(),
    library.fromEnv(),
  );

const expect = (expected) => (value) => assert.deepEqual(value, expected);

test("a chain goes on after the providers which find nothing", () =>
  pipe(
    LIBRARIES,
    map(pipe(createChain, outcome)),
    forEach(expect({ accessKeyId: "ENVIRONMENT" })),
  ));

const HOUR = 3600e3;

const expiration = new Date(0);

const giveExpiration = () => give({ expiration });

const expireAfter = ({ createCredentialChain }) =>
  pipe(
    [give, giveExpiration],
    map((provider) => createCredentialChain(provider).expireAfter(HOUR)),
    map(applyTo()),
  );

test("expireAfter gives an expiration to the credentials without one", ({
  mock,
}) =>
  pipe(
    LIBRARIES,
    tap(() => mock.timers.enable({ apis: ["Date"], now: 1e12 })),
    map(expireAfter),
    forEach(
      expect([
        { accessKeyId: "A", expiration: new Date(1e12 + HOUR) },
        { accessKeyId: "A", expiration },
      ]),
    ),
  ));

test("expireAfter refuses less than five minutes, at once", () =>
  pipe(
    LIBRARIES,
    forEach(({ createCredentialChain }) =>
      assert.throws(() => createCredentialChain(give).expireAfter(1000), {
        message:
          "@aws-sdk/credential-providers - createCredentialChain(...).expireAfter(ms) may not be called with a duration lower than five minutes.",
      }),
    ),
  ));

// The entries of a CommonJS module
const INTEROP = ["default", "module.exports"];

test("the names are the ones of the AWS SDK, except aws login", () =>
  pipe(
    sdk,
    keys,
    filterOut(isIn([...INTEROP, ...keys(own)])),
    expect(["fromLoginCredentials"]),
  ));
