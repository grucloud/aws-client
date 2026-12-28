import assert from "node:assert/strict";
import { afterEach, describe, test } from "node:test";
import { forEach, pipe, tap } from "riocuru";
import { setEnv } from "../../test/fakeAwsEnv.js";
import { endpointSettings } from "../endpointSettings.js";

afterEach(() => {
  delete process.env.AWS_USE_FIPS_ENDPOINT;
});

const CODE = { clientConfig: { useFipsEndpoint: () => false } };

const PROFILE = { use_fips_endpoint: "true", use_dualstack_endpoint: "true" };

const cases = [
  ["nothing", {}, { options: {} }, [false, false]],
  ["the profile", {}, { options: {}, settings: PROFILE }, [true, true]],
  [
    "the environment first",
    { AWS_USE_FIPS_ENDPOINT: "false" },
    { options: {}, settings: PROFILE },
    [false, true],
  ],
  [
    "the code first",
    { AWS_USE_FIPS_ENDPOINT: "true" },
    { options: CODE },
    [false, false],
  ],
];

describe("the settings of the endpoints of STS and SSO", () =>
  pipe(
    cases,
    forEach(([name, env, context, [useFipsEndpoint, useDualstackEndpoint]]) =>
      test(name, () =>
        pipe(
          context,
          tap(() => setEnv(env)),
          endpointSettings,
          (settings) =>
            assert.deepEqual(settings, {
              useFipsEndpoint,
              useDualstackEndpoint,
            }),
        ),
      ),
    ),
  ));
