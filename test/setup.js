import { findDocker } from "@grucloud/docker-client/findDocker.js";
import { createTar } from "@grucloud/docker-client/tar.js";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { mkdir, readFile } from "node:fs/promises";
import { get as request } from "node:https";
import { homedir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import {
  pipe,
  eq,
  get,
  first,
  callProp,
  tap,
  tryCatch,
  unless,
  when,
  reject,
  switchCase,
  noop,
  objOf,
} from "riocuru";
import { port, endpoint, directory, certificate } from "./emulator.js";

const image = "aws-emulator";
const dockerfile = join(import.meta.dirname, "emulator", "Dockerfile");
const owned = [];

const on = (event) => (req) => once(req, event);

const remember = (container) => (name) => owned.push({ container, name });

const pause = () => delay(500);

const healthy = tryCatch(
  pipe(
    () => readFile(certificate),
    (ca) =>
      request(endpoint + "/__admin/health", {
        ca,
        signal: AbortSignal.timeout(2000),
        agent: false,
      }),
    on("response"),
    first,
    tap(callProp("resume")),
    eq(get("statusCode"), 200),
  ),
  () => false,
);

const localDocker = pipe(
  findDocker,
  unless(Boolean, () => reject(new Error("No local Docker daemon found"))),
);

const create = ({ container }) =>
  container.create({
    name: "aws-client-" + randomUUID(),
    body: {
      Image: image,
      Cmd: ["-p", port],
      Env: ["HOME=" + homedir()],
      ExposedPorts: { [`${port}/tcp`]: {} },
      HostConfig: {
        Memory: 2 * 1024 ** 3,
        Binds: [directory + ":" + directory],
        PortBindings: {
          [`${port}/tcp`]: [{ HostIp: "127.0.0.1", HostPort: port }],
        },
      },
    },
  });

const readText = (encoding) => (file) => readFile(file, encoding);

const buildImage = ({ image: images }) =>
  pipe(
    dockerfile,
    readText("utf8"),
    objOf("Dockerfile"),
    createTar,
    (body) => ({ options: { t: image }, body }),
    images.build,
  );

const createContainer = tryCatch(
  create,
  switchCase(
    eq(get("response.status"), 404),
    (_error, client) => pipe(client, tap(buildImage), create),
    reject,
  ),
);

const start = pipe(
  () => mkdir(directory, { recursive: true }),
  localDocker,
  (client) =>
    pipe(
      client,
      createContainer,
      get("Id"),
      tap(remember(client.container)),
      objOf("name"),
      client.container.start,
    ),
);

const waitReady = (attempt) =>
  pipe(
    attempt,
    switchCase(
      healthy,
      noop,
      eq(60),
      () => reject(new Error("AWS Emulator did not become healthy")),
      pipe(tap(pause), (count) => waitReady(count + 1)),
    ),
  );

// Docker returns the immutable ID of the container created by this run.
export const globalTeardown = pipe(
  () => owned.pop(),
  when(Boolean, ({ container, name }) =>
    container.delete({ name, options: { force: 1 } }),
  ),
);

const startAndWait = tryCatch(
  pipe(start, () => 0, waitReady),
  pipe(tap(globalTeardown), reject),
);

export const globalSetup = pipe(
  unless(healthy, startAndWait),
  tap(() => (process.env.NODE_EXTRA_CA_CERTS = certificate)),
);
