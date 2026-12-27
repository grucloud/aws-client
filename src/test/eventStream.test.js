import "../../test/fakeAwsEnv.js";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import { Readable } from "node:stream";
import { describe, mock, test } from "node:test";
import {
  all,
  applyTo,
  assign,
  callProp,
  first,
  forEach,
  get,
  map,
  noop,
  pick,
  pipe,
  reduce,
  tap,
  tryCatch,
} from "riocuru";
import * as sdk from "@aws-sdk/client-lambda";
import { InvokeWithResponseStream, lambda } from "@grucloud/aws-client-lambda";
import * as v3 from "@grucloud/aws-client-lambda/v3";
import { event, message, readEvents } from "../../test/events.js";
import { config, expect } from "../../test/mock.js";

// The answers in several parts, with the same bytes for the AWS SDK and for ours

const input = { FunctionName: "name" };

const chunk = event({ name: "PayloadChunk", body: "text" });

const complete = event({ name: "InvokeComplete", body: '{"ErrorCode":"E"}' });

const invoke = ({ library, options, ...rest }) =>
  new library.LambdaClient({ ...config, maxAttempts: 2, ...rest }).send(
    new library.InvokeWithResponseStreamCommand(input),
    options,
  );

// The AWS SDK adds a line about its hidden field $response.
// forEach reads the whole stream first, reduce reads one event at a time.
const append = (...[events, event]) =>
  pipe(events, tap(callProp("push", event)));

const errorOf = all({
  name: get("name"),
  message: pipe(get("message"), callProp("split", "\n"), first),
});

// The events before the error are kept.
const collect = pipe(
  (stream) => ({ stream, events: [] }),
  assign({
    error: tryCatch(
      ({ stream, events }) => pipe(stream, reduce(append, events), noop),
      errorOf,
    ),
  }),
  pick(["events", "error"]),
);

const read = tryCatch(
  pipe(invoke, get("EventStream"), collect),
  all({ failed: errorOf, status: get("$metadata.httpStatusCode") }),
);

const handlerOf = (chunks) => ({
  handle: mock.fn(() => ({
    response: { statusCode: 200, headers: {}, body: Readable.from(chunks) },
  })),
});

const run = (chunks) =>
  pipe(
    (library) => ({ library, requestHandler: handlerOf(chunks) }),
    all({ result: read, handle: get("requestHandler.handle") }),
    ({ result, handle }) => ({ ...result, attempts: handle.mock.callCount() }),
  );

const compare = (chunks) =>
  pipe([v3, sdk], map(run(chunks)), ([ours, theirs]) =>
    assert.deepEqual(ours, theirs),
  );

// The same bytes, with another one at a position
const change = ({ bytes, position }) =>
  Buffer.from(bytes).fill(bytes.at(position) ^ 1, position, position + 1);

const errorMessage = message({
  headers: {
    ":message-type": "error",
    ":error-code": "InternalError",
    ":error-message": "reason",
  },
});

const exception = message({
  headers: {
    ":message-type": "exception",
    ":exception-type": "TooManyRequestsException",
  },
  body: '{"message":"slow"}',
});

// One header of each type before the ones of an event
const everyHeader = Buffer.concat([
  Buffer.from([1, 97, 0]),
  Buffer.from([1, 98, 1]),
  Buffer.from([1, 99, 2, 1]),
  Buffer.from([1, 100, 3, 0, 1]),
  Buffer.from([1, 101, 4, 0, 0, 0, 1]),
  Buffer.from([1, 102, 5, 0, 0, 0, 0, 0, 0, 0, 1]),
  Buffer.from([1, 103, 6, 0, 2, 1, 2]),
  Buffer.from([1, 104, 8, 0, 0, 0, 0, 0, 0, 0, 1]),
  Buffer.from([1, 105, 9, ...Array(16).fill(1)]),
  chunk.subarray(12, 12 + chunk.readUInt32BE(4)),
]);

const answer = Buffer.concat([chunk, chunk, complete]);

const damaged = change({ bytes: chunk, position: chunk.length - 6 });

const SAME = {
  "one chunk": [answer],
  "a chunk for each byte": [...answer].map((byte) => Buffer.of(byte)),
  "a chunk which ends in the prelude": [
    answer.subarray(0, chunk.length + 5),
    answer.subarray(chunk.length + 5),
  ],
  "no event": [],
  "an empty chunk": [Buffer.alloc(0), chunk],
  "events without body": [
    event({ name: "PayloadChunk" }),
    event({ name: "InvokeComplete" }),
  ],
  "an unknown event": [event({ name: "Other", body: "x" }), chunk],
  "headers of every type": [message({ headers: everyHeader, body: "text" })],
  "a first error": [errorMessage],
  "a later error": [chunk, errorMessage],
  "an error without message": [
    chunk,
    message({
      headers: {
        ":message-type": "error",
        ":error-code": "E",
        ":error-message": "",
      },
    }),
  ],
  "a first exception, which is sent again": [exception],
  "a later exception": [chunk, exception],
  "an unknown type of message": [
    chunk,
    message({ headers: { ":message-type": "x", ":event-type": "Other" } }),
  ],
  "a wrong checksum": [chunk, damaged],
  "a wrong checksum of the prelude": [
    chunk,
    change({ bytes: chunk, position: 9 }),
  ],
  "a truncated event": [chunk, chunk.subarray(0, 40)],
};

describe("The answers in several parts are read as the AWS SDK does", () =>
  pipe(
    SAME,
    Object.entries,
    forEach(([name, chunks]) => test(name, () => compare(chunks))),
  ));

const checkError = (message) =>
  pipe(run, applyTo(v3), all([get("events.length"), get("error")]), (actual) =>
    assert.deepEqual(actual, [1, { name: "Error", message }]),
  );

test("A damaged event is an error, after the events before it", () =>
  pipe(
    [chunk, damaged],
    checkError(
      "The message checksum (3619545715) did not match the expected value of 3467039538",
    ),
  ));

// A length of 0 with the right checksum: the AWS SDK waits for the rest.
const short = Buffer.concat([Buffer.alloc(8), Buffer.from("6522df69", "hex")]);

test("A length which is too short is an error", () =>
  pipe(
    [chunk, short],
    checkError(
      "Provided message too short to accommodate event stream message overhead",
    ),
  ));

const fetchAnswer = () =>
  new Response(answer, {
    headers: {
      "x-amz-executed-version": "3",
      "x-amzn-requestid": "id",
      "content-type": "application/json",
    },
  });

const text = {
  PayloadChunk: { Payload: Uint8Array.from(Buffer.from("text")) },
};

test("The client which is not v3 has the events too", () =>
  pipe(
    { ...config, fetch: fetchAnswer },
    lambda,
    (client) => client(InvokeWithResponseStream, input),
    map(readEvents),
    expect({
      EventStream: [text, text, { InvokeComplete: { ErrorCode: "E" } }],
      $metadata: { httpStatusCode: 200, requestId: "id" },
      ExecutedVersion: "3",
      ResponseStreamContentType: "application/json",
      StatusCode: 200,
    }),
  ));

test("An answer without body has no event", () =>
  pipe(
    { ...config, fetch: () => new Response(null) },
    lambda,
    (client) => client(InvokeWithResponseStream, input),
    get("EventStream"),
    readEvents,
    expect([]),
  ));

const listen = callProp("listen", 0, "127.0.0.1");

const waitForServer = (server) => once(server, "listening");

// The answer of a server which sends one event, and does not end
const start = pipe(
  assign({
    answer: () => Promise.withResolvers(),
  }),
  assign({
    server: ({ answer }) =>
      createServer((...[request, response]) => {
        request.resume();
        response.write(chunk);
        answer.resolve(response);
      }),
  }),
  tap(pipe(get("server"), listen, waitForServer)),
);

const open = ({ server, transport, signal }) =>
  invoke({
    library: v3,
    ...transport,
    endpoint: `http://127.0.0.1:${server.address().port}`,
    options: { abortSignal: signal },
  });

// Reads the first event, then gives the rest: { iterator, response }
const readFirst = pipe(
  assign({
    iterator: pipe(
      open,
      get("EventStream"),
      callProp(Symbol.asyncIterator),
      tap(pipe(callProp("next"), get("value"), expect(text))),
      (iterator) => ({ next: () => iterator.next(), iterator }),
    ),
    response: get("answer.promise"),
  }),
);

const withAnswer = (check) =>
  pipe(
    start,
    tryCatch(pipe(readFirst, check), undefined, ({ server }) => {
      server.closeAllConnections();
      server.close();
    }),
  );

const TRANSPORTS = {
  "the handler of Node.js": {},
  fetch: { fetch: globalThis.fetch },
};

const waitForClose = (response) => once(response, "close");

const checkClosed = pipe(
  all([
    pipe(get("response"), waitForClose),
    ({ iterator }) => iterator.iterator.return(),
  ]),
  noop,
);

const checkLost = pipe(
  tap(({ response }) => response.destroy()),
  ({ iterator }) => assert.rejects(iterator.next, { code: "ECONNRESET" }),
);

const checkAborted = pipe(
  tap(({ controller }) => controller.abort()),
  ({ iterator }) => assert.rejects(iterator.next, { name: "AbortError" }),
);

pipe(
  TRANSPORTS,
  Object.entries,
  forEach(([name, transport]) =>
    describe("With " + name, () => {
      test("the connection is closed when the caller stops", () =>
        pipe({ transport }, withAnswer(checkClosed)));

      test("a lost connection is an error of the loop", () =>
        pipe({ transport }, withAnswer(checkLost)));

      test("the signal stops the loop", () =>
        pipe(
          { transport },
          assign({ controller: () => new AbortController() }),
          assign({ signal: get("controller.signal") }),
          withAnswer(checkAborted),
        ));
    }),
  ),
);
