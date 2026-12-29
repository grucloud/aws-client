import { crc32 } from "node:zlib";
import {
  all,
  callProp,
  eq,
  filterOut,
  first,
  get,
  identity,
  map,
  or,
  pipe,
  switchCase,
  when,
  endsWith,
} from "riocuru";

// Messages of application/vnd.amazon.eventstream

const concat = (parts) => Buffer.concat(parts);

const toInteger = (size) =>
  pipe(callProp("toString", 16), callProp("padStart", size * 2, "0"), (text) =>
    Buffer.from(text, "hex"),
  );

const withChecksum = pipe(
  all([identity, pipe((bytes) => crc32(bytes), toInteger(4))]),
  concat,
);

// The type 7 is a text.
const header = pipe(
  all([
    pipe(get("0.length"), toInteger(1)),
    pipe(first, Buffer.from),
    () => Uint8Array.of(7),
    pipe(get("1.length"), toInteger(2)),
    pipe(get("1"), Buffer.from),
  ]),
  concat,
);

const toFields = switchCase(
  Buffer.isBuffer,
  identity,
  pipe(Object.entries, map(header), concat),
);

const OVERHEAD = 16;

const preludeOf = pipe(
  all([
    pipe(
      ({ fields, content }) => OVERHEAD + fields.length + content.length,
      toInteger(4),
    ),
    pipe(get("fields.length"), toInteger(4)),
  ]),
  concat,
  withChecksum,
);

// headers: their texts by name, or their bytes
export const message = pipe(
  all({
    fields: pipe(get("headers"), toFields),
    content: pipe(get("body", ""), Buffer.from),
  }),
  all([preludeOf, get("fields"), get("content")]),
  concat,
  withChecksum,
);

export const event = ({ name, body }) =>
  message({
    headers: { ":message-type": "event", ":event-type": name },
    body,
  });

// Every event of an operation, with the body that toBody gives for its shape
export const eventsReply = (toBody) =>
  pipe(
    get("output.events.1"),
    Object.entries,
    // They are not events: see cloudwatch-logs.test.js.
    filterOut(
      pipe(
        first,
        or(endsWith("Exception"), eq("KMSOptInRequired")),
      ),
    ),
    map(all({ name: first, body: pipe(get("1"), toBody) })),
    map(event),
    concat,
  );

const isEvents = (value) => Symbol.asyncIterator in Object(value);

export const readEvents = when(isEvents, (events) => Array.fromAsync(events));
