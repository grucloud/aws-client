import "../../test/fakeAwsEnv.js";
import { once } from "node:events";
import http from "node:http";
import http2 from "node:http2";
import { Readable } from "node:stream";
import { after, describe, test } from "node:test";
import {
  assign,
  callProp,
  first,
  forEach,
  get,
  map,
  objOf,
  pipe,
  set,
  tap,
  tryCatch,
} from "riocuru";
import { NodeHttp2Handler, NodeHttpHandler } from "@smithy/node-http-handler";
import * as sdk from "@aws-sdk/client-s3";
import * as own from "@grucloud/aws-client-s3/v3";
import { NodeHttpHandler as OwnHandler } from "@grucloud/node-http-handler";
import { config, expect } from "../../test/mock.js";

// The handlers of the AWS SDK, with a real server

const received = { connections: 0, bodies: [] };

const statusOf = pipe(get("url"), callProp("match", /\d{3}/), first, Number);

const answer = (...[request, response]) =>
  pipe(
    request,
    callProp("toArray"),
    (chunks) => {
      received.bodies.push(Buffer.concat(chunks).toString());
    },
    () => response.writeHead(statusOf(request)).end(),
  );

const waitForServer = (server) => once(server, "listening");

const listen = pipe(
  tap(callProp("listen", 0, "127.0.0.1")),
  tap(waitForServer),
  tap((server) => after(() => server.close())),
  (server) => `http://127.0.0.1:${server.address().port}`,
);

const countConnections = tap(
  callProp("on", "connection", () => {
    received.connections += 1;
  }),
);

// { createServer } => the address of a server which answers
const startServer = pipe(
  ({ createServer }) => createServer(answer),
  countConnections,
  listen,
);

const reset = tap(() => {
  received.connections = 0;
  received.bodies = [];
});

const createClient = ({ library, endpoint, requestHandler }) =>
  new library.S3({
    ...config,
    endpoint,
    requestHandler,
    forcePathStyle: true,
    maxAttempts: 1,
  });

const nameOf = tryCatch(
  pipe(
    ({ client, method, input }) => client[method]({ Bucket: "b", ...input }),
    () => "answered",
  ),
  get("name"),
);

const toKey = pipe(String, objOf("Key"));

const ONE_SOCKET = { keepAlive: true, maxSockets: 1 };

const deleteTwice = pipe(
  reset,
  assign({
    endpoint: () => startServer(http),
    requestHandler: ({ Handler }) =>
      new Handler({ httpAgent: new http.Agent(ONE_SOCKET) }),
  }),
  assign({ client: createClient }),
  assign({ method: () => "deleteObject", input: pipe(get("status"), toKey) }),
  (request) => [request, request],
  map.series(nameOf),
  (names) => ({ names, connections: received.connections }),
);

const sameDeletes = (context) =>
  pipe(
    [own, sdk],
    map.series((library) => deleteTwice({ ...context, library })),
    ([ours, theirs]) => {
      expect(theirs)(ours);
      expect(1)(ours.connections);
    },
  );

describe("an empty answer gives its connection back, as with the AWS SDK", () =>
  pipe(
    [200, 204, 205, 304],
    forEach((status) =>
      test(`${status}`, () =>
        pipe(
          [OwnHandler, NodeHttpHandler],
          map.series((Handler) => sameDeletes({ Handler, status })),
        )),
    ),
  ));

const chunks = async function* () {
  yield Buffer.from("hello");
};

const createBody = () => Readable.from(chunks());

const uploadWithHttp2 = (options) =>
  pipe(
    { library: own, ...options },
    reset,
    assign({
      endpoint: () => startServer(http2),
      requestHandler: () => new NodeHttp2Handler(),
    }),
    tap(({ requestHandler }) => after(() => requestHandler.destroy())),
    assign({ client: createClient }),
    set("method", "putObject"),
    nameOf,
    (name) => ({ name, bodies: received.bodies }),
  );

describe("HTTP/2", () => {
  test("sends a text", () =>
    pipe(
      { input: { Key: "200", Body: "hello" } },
      uploadWithHttp2,
      expect({ name: "answered", bodies: ["hello"] }),
    ));

  test("sends a stream with its checksum", () =>
    pipe(
      { Key: "200", ContentLength: 5 },
      assign({ Body: createBody }),
      objOf("input"),
      uploadWithHttp2,
      expect({
        name: "answered",
        bodies: ["5\r\nhello\r\n0\r\nx-amz-checksum-crc32:NhCmhg==\r\n\r\n"],
      }),
    ));
});
