import { execFile } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import http from "node:http";
import https from "node:https";
import net from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { pipe, all, assign, callProp, get, noop, tap } from "riocuru";

const waitForListening = (server) => once(server, "listening");

const listen = pipe(callProp("listen", 0, "127.0.0.1"), tap(waitForListening));

// The server counts its connections, and is closed after the test.
export const start =
  (createServer, protocol = "http") =>
  (t) =>
    pipe(
      { t },
      assign({ onConnection: () => t.mock.fn(), server: createServer }),
      tap(({ server }) => t.after(() => server.close())),
      tap(({ server, onConnection }) => server.on("connection", onConnection)),
      tap(pipe(get("server"), listen)),
      assign({
        url: ({ server }) =>
          `${protocol}://127.0.0.1:${server.address().port}/`,
      }),
    );

export const serve = (listener) => () =>
  http.createServer((...args) => listener(...args));

export const answer = ({
  wait = 0,
  status = 200,
  headers = {},
  body = "ok",
} = {}) =>
  serve((...[, response]) =>
    setTimeout(() => response.writeHead(status, headers).end(body), wait),
  );

export const connectionCount = ({ onConnection }) =>
  onConnection.mock.callCount();

// A socket which never connects
export const deadSocket = () =>
  Object.defineProperty(new net.Socket(), "connecting", { value: true });

// It accepts the connection, then stays silent.
export const silent = () =>
  net.createServer((socket) => socket.on("error", noop).resume());

const execute = promisify(execFile);

const readFrom = (name) => (directory) => pipe(join(directory, name), readFile);

const openssl = [
  ...["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "1"],
  ...["-subj", "/CN=127.0.0.1", "-addext", "subjectAltName=IP:127.0.0.1"],
  ...["-keyout", "key.pem", "-out", "cert.pem"],
];

// The key only exists during the test.
export const createCertificate = (t) =>
  pipe(
    "node-http-handler-",
    (prefix) => join(tmpdir(), prefix),
    mkdtemp,
    tap((directory) => t.after(() => rm(directory, { recursive: true }))),
    tap((cwd) => execute("openssl", openssl, { cwd })),
    all({ key: readFrom("key.pem"), cert: readFrom("cert.pem") }),
  );

export const secure = (certificate) => () =>
  https.createServer(certificate, (...[, response]) => response.end("secure"));
