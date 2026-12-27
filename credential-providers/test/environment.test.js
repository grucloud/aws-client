import test from "node:test";
import assert from "node:assert/strict";
import { pipe, applyTo, get, map } from "riocuru";
import { fromIni, loadConfig } from "@grucloud/credential-providers";
import { files, setEnv } from "./setup.js";

// In its own file: the environment is the one of the process.
setEnv({
  AWS_PROFILE: "static",
  AWS_REGION: "ap-south-1",
  HOME: import.meta.dirname,
  AWS_CONFIG_FILE: "~/fixtures/config",
  AWS_SHARED_CREDENTIALS_FILE: files.filepath,
  AWS_ACCESS_KEY_ID: "",
});

const expect = (expected) => (value) => assert.deepEqual(value, expected);

const configFileSelector = get("region");

const providers = [
  fromIni(),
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
    expect([
      { accessKeyId: "STATIC", secretAccessKey: "static" },
      "eu-west-1",
      "eu-west-2",
      "ap-south-1",
    ]),
  ));

test("a role of the environment without keys is refused", () =>
  assert.rejects(fromIni({ profile: "environment" }), {
    name: "CredentialsProviderError",
    message: "Unable to find environment variable credentials.",
  }));
