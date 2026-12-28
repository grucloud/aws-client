/* eslint-disable riocuru/no-imperative-control-flow, riocuru/no-mutable-binding, riocuru/no-strict-equality, riocuru/no-block-arrow -- Generators, which read a stream as the caller asks for its events. */
import { crc32 } from "node:zlib";
import {
  all,
  assign,
  callProp,
  eq,
  get,
  identity,
  isEmpty,
  not,
  objOf,
  pipe,
  reject,
  switchCase,
  tryCatch,
  when,
} from "riocuru";
import { metadataOf } from "./metadata.js";
import { eventError } from "./serviceError.js";

// The answers in several parts, application/vnd.amazon.eventstream. A message is its
// length, the length of its headers, a checksum of both, the headers, the body, and a
// checksum of all. The errors have the messages of the AWS SDK.

const PRELUDE = 12;

const CHECKSUM = 4;

// Without the second argument of a stage
const checksumOf = (bytes) => crc32(bytes);

const fail = (message) => reject(new Error(message));

const checkPrelude = pipe(
  all({
    expected: callProp("readUInt32BE", 8),
    actual: pipe(callProp("subarray", 0, 8), checksumOf),
    length: callProp("readUInt32BE", 0),
  }),
  when(
    not(eq(get("expected"), get("actual"))),
    pipe(
      ({ expected, actual }) =>
        `The prelude checksum specified in the message (${expected}) does not match the calculated CRC32 checksum (${actual})`,
      fail,
    ),
  ),
  when(
    ({ length }) => length < PRELUDE + CHECKSUM,
    () =>
      fail(
        "Provided message too short to accommodate event stream message overhead",
      ),
  ),
);

const checkMessage = pipe(
  all({
    expected: (bytes) => bytes.readUInt32BE(bytes.length - CHECKSUM),
    actual: pipe(callProp("subarray", 0, -CHECKSUM), checksumOf),
  }),
  when(
    not(eq(get("expected"), get("actual"))),
    pipe(
      ({ expected, actual }) =>
        `The message checksum (${actual}) did not match the expected value of ${expected}`,
      fail,
    ),
  ),
);

// The bytes of each message, whatever the chunks are
async function* splitMessages(body) {
  let chunks = [];
  let size = 0;
  let needed = PRELUDE;
  for await (const chunk of body ?? []) {
    chunks.push(chunk);
    size += chunk.length;
    if (size >= needed) {
      let bytes = Buffer.concat(chunks);
      needed = PRELUDE;
      while (bytes.length >= needed) {
        await checkPrelude(bytes);
        needed = bytes.readUInt32BE(0);
        if (bytes.length >= needed) {
          yield bytes.subarray(0, needed);
          bytes = bytes.subarray(needed);
          needed = PRELUDE;
        }
      }
      chunks = [bytes];
      size = bytes.length;
    }
  }
  if (size) {
    await fail("Truncated event message received.");
  }
}

// The size of the value of a header, by type: true, false, byte, short, integer, long,
// bytes, text, date and UUID. The size of bytes and texts is in the 2 bytes before.
const SIZES = [0, 0, 1, 2, 4, 8, undefined, undefined, 8, 16];

const TEXT = 7;

const valueOf = ({ bytes, type, start }) =>
  pipe(
    SIZES,
    get([type]),
    switchCase(
      eq(undefined),
      () => ({ start: start + 2, end: start + 2 + bytes.readUInt16BE(start) }),
      (size) => ({ start, end: start + size }),
    ),
  );

// { ":event-type": "Records" }: only the texts, the services use no other type here.
const readHeaders = (bytes) => {
  const headers = {};
  let position = 0;
  while (position < bytes.length) {
    const nameStart = position + 1;
    const nameEnd = nameStart + bytes[position];
    const type = bytes[nameEnd];
    const { start, end } = valueOf({ bytes, type, start: nameEnd + 1 });
    if (type === TEXT) {
      const name = bytes.toString("utf8", nameStart, nameEnd);
      headers[name] = bytes.toString("utf8", start, end);
    }
    position = end;
  }
  return headers;
};

const toMessage = (bytes) => {
  const bodyStart = PRELUDE + bytes.readUInt32BE(4);
  return {
    headers: readHeaders(bytes.subarray(PRELUDE, bodyStart)),
    body: bytes.subarray(bodyStart, -CHECKSUM),
  };
};

const otherError = ({ name, message }) =>
  reject(Object.assign(new Error(message), { name }));

const isMessageType = (type) => eq(get(["headers", ":message-type"]), type);

// SessionTimeoutException of CloudWatch Logs is one of the events of the model. As in the
// AWS SDK, the other exceptions have the text of the body as message.
const exceptionOf = switchCase(
  ({ shapes, name }) => Object.hasOwn(shapes, name),
  pipe(
    all({
      name: get("name"),
      fields: ({ shapes, name, body, parse }) =>
        parse({ shape: shapes[name], text: String(body) }),
    }),
    eventError,
  ),
  pipe(
    all({ name: get("name"), message: pipe(get("body"), String) }),
    otherError,
  ),
);

const checkType = switchCase(
  isMessageType("event"),
  identity,
  isMessageType("error"),
  pipe(
    get("headers"),
    all({
      name: get([":error-code"]),
      message: pipe(get([":error-message"]), when(isEmpty, "UnknownError")),
    }),
    otherError,
  ),
  isMessageType("exception"),
  pipe(assign({ name: get(["headers", ":exception-type"]) }), exceptionOf),
  pipe(
    ({ headers }) => `Unrecognizable event type: ${headers[":event-type"]}`,
    fail,
  ),
);

const BLOB = 4;

const readValue = switchCase(
  eq(get("shape"), BLOB),
  ({ body }) => new Uint8Array(body),
  pipe(assign({ text: pipe(get("body"), String) }), ({ parse, shape, text }) =>
    parse({ shape, text }),
  ),
);

// An event is one field which is the whole body, [field, shape], or all its fields.
const readEvent = switchCase(
  pipe(get("shape"), Array.isArray),
  ({ shape: [key, shape], ...rest }) =>
    pipe({ ...rest, shape }, readValue, objOf(key)),
  readValue,
);

// { Records: { Payload } }. As in the AWS SDK, an event which is not in the model is
// ignored.
async function* readEvents({ body, shapes, parse }) {
  for await (const bytes of splitMessages(body)) {
    await checkMessage(bytes);
    const message = await checkType({ ...toMessage(bytes), shapes, parse });
    const name = message.headers[":event-type"];
    if (Object.hasOwn(shapes, name)) {
      const shape = shapes[name];
      yield { [name]: await readEvent({ parse, shape, body: message.body }) };
    }
  }
}

async function* startWith({ first, iterator }) {
  try {
    for (let next = first; !next.done; next = await iterator.next()) {
      yield next.value;
    }
  } finally {
    // Closes the connection when the caller stops before the end.
    await iterator.return();
  }
}

// As in the AWS SDK, the request fails when its first event is an error.
const readFirst = tryCatch(
  ({ iterator }) => iterator.next(),
  (error, { response }) => {
    error.$metadata = metadataOf(response);
    return reject(error);
  },
);

// parse: { shape, text } => the value. Gives { [field]: the events }
export const readEventStream = pipe(
  assign({
    field: get("output.events.0"),
    shapes: get("output.events.1"),
    body: get("response.body"),
  }),
  assign({ iterator: readEvents }),
  assign({ first: readFirst }),
  assign({ events: startWith }),
  ({ field, events }) => ({ [field]: events }),
);
