import { once } from "node:events";
import http from "node:http";
import { assign, callProp, get, noop, pipe, tap, tryCatch } from "riocuru";

const listen = callProp("listen", 0, "127.0.0.1");

const waitForServer = (server) => once(server, "listening");

const createServer = pipe(
  assign({
    server: ({ requests, status, onData }) =>
      http.createServer((request, response) =>
        pipe(
          request,
          tap((request) => {
            request.once("data", onData);
          }),
          callProp("toArray"),
          (chunks) => {
            requests.push({
              url: request.url,
              headers: request.headers,
              body: Buffer.concat(chunks).toString(),
            });
          },
          () => response.writeHead(status).end(),
        ),
      ),
  }),
  tap(pipe(get("server"), listen, waitForServer)),
  assign({
    endpoint: ({ server }) => `http://127.0.0.1:${server.address().port}`,
  }),
);

// Runs a function with a server which keeps its requests: ({ endpoint, requests }) => …
export const withServer = ({ run, status = 200, onData = noop }) =>
  pipe(
    { requests: [], status, onData },
    createServer,
    tryCatch(run, undefined, ({ server }) => {
      server.closeAllConnections();
      server.close();
    }),
  );
