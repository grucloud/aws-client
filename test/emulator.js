import { homedir } from "node:os";
import { join } from "node:path";
import { readFile } from "node:fs/promises";
import { pipe, all, get, callProp } from "riocuru";

const credential = (key) =>
  pipe(
    callProp("match", new RegExp("^" + key + "[ \\t]*=[ \\t]*(\\S+)", "m")),
    get(1),
  );

export const port = "9297";

export const endpoint = `https://127.0.0.1:${port}`;

export const directory = join(homedir(), ".aws", "emulator");

export const certificate = join(directory, port, "ca.pem");

const credentialsFile = join(directory, port, "emulator_credentials");

const readText = (encoding) => (file) => readFile(file, encoding);

const credentials = pipe(
  () => credentialsFile,
  readText("utf8"),
  all({
    accessKeyId: credential("aws_access_key_id"),
    secretAccessKey: credential("aws_secret_access_key"),
  }),
);

// Never let an integration test default to a real AWS endpoint.
export const emulator = (service) =>
  service({
    endpoint,
    region: "us-east-1",
    credentials,
  });

// The same for a class of the v3 clients
export const emulatorClient = (Client) =>
  new Client({
    endpoint,
    region: "us-east-1",
    credentials,
    forcePathStyle: true,
  });
