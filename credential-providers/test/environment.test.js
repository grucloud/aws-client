import test from "node:test";
import assert from "node:assert/strict";
import { pipe, applyTo } from "riocuru";
import { fromIni } from "@grucloud/credential-providers";
import {
  directory,
  files,
  setEnv,
} from "../../node-config-provider/test/setup.js";

// In its own file: the environment is the one of the process.
setEnv({
  AWS_PROFILE: "static",
  AWS_REGION: "ap-south-1",
  HOME: directory,
  AWS_CONFIG_FILE: "~/fixtures/config",
  AWS_SHARED_CREDENTIALS_FILE: files.filepath,
  AWS_ACCESS_KEY_ID: "",
});

const expect = (expected) => (value) => assert.deepEqual(value, expected);

test("the variables of the environment choose the files and the profile", () =>
  pipe(
    {},
    fromIni,
    applyTo(),
    expect({ accessKeyId: "STATIC", secretAccessKey: "static" }),
  ));

test("a role of the environment without keys is refused", () =>
  assert.rejects(fromIni({ profile: "environment" }), {
    name: "CredentialsProviderError",
    message: "Unable to find environment variable credentials.",
  }));
