import { join } from "node:path";
import { tmpdir } from "node:os";
import { pipe, forEach } from "riocuru";

export const setEnv = pipe(
  Object.entries,
  forEach(([name, value]) => (process.env[name] = value)),
);

// Never read the AWS files or the variables of the person who runs the tests.
const missing = join(tmpdir(), "aws-client-missing");

setEnv({
  HOME: missing,
  AWS_CONFIG_FILE: missing,
  AWS_SHARED_CREDENTIALS_FILE: missing,
  AWS_ACCESS_KEY_ID: "ENVIRONMENT",
  AWS_SECRET_ACCESS_KEY: "secret",
  AWS_SESSION_TOKEN: "session",
});

delete process.env.AWS_PROFILE;
delete process.env.AWS_REGION;
delete process.env.AWS_ACCOUNT_ID;

// The files are in its fixtures
export const directory = import.meta.dirname;

const fixture = (name) => join(directory, "fixtures", name);

export const files = {
  filepath: fixture("credentials"),
  configFilepath: fixture("config"),
};
