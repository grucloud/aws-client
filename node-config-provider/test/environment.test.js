import test from "node:test";
import assert from "node:assert/strict";
import { pipe, applyTo, get, map } from "riocuru";
import { loadConfig } from "@grucloud/node-config-provider";
import { directory, files, setEnv } from "../../test/fakeAwsEnv.js";

// In its own file: the environment is the one of the process.
setEnv({
  AWS_PROFILE: "static",
  AWS_REGION: "ap-south-1",
  HOME: directory,
  AWS_CONFIG_FILE: "~/fixtures/config",
  AWS_SHARED_CREDENTIALS_FILE: files.filepath,
});

const expect = (expected) => (value) => assert.deepEqual(value, expected);

const configFileSelector = get("region");

const providers = [
  loadConfig({ configFileSelector }),
  loadConfig({ configFileSelector }, { profile: "both" }),
  loadConfig({
    configFileSelector,
    environmentVariableSelector: get("AWS_REGION"),
  }),
];

test("the variables of the environment choose the files and the profile", () =>
  pipe(
    providers,
    map(applyTo()),
    expect(["eu-west-1", "eu-west-2", "ap-south-1"]),
  ));
