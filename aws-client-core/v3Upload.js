import { fstat, ReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";
import { promisify } from "node:util";
import {
  append,
  assign,
  callProp,
  eq,
  get,
  gte,
  not,
  pipe,
  set,
  switchCase,
  when,
} from "riocuru";
import { checkAlgorithm, checksumHeader, createHasher } from "./v3Checksum.js";

// The upload of a stream to S3, which is not read in advance: its checksum is sent
// after its bytes, in the format aws-chunked.

const statOf = switchCase(
  not(eq(get("path"), undefined)),
  pipe(get("path"), stat),
  pipe(get("fd"), promisify(fstat)),
);

// The options start and end of createReadStream
const remaining = ({ size, start = 0, end = Infinity }) =>
  Math.max(0, Math.min(end + 1, size) - start);

const fileLength = (file) =>
  pipe(
    file,
    statOf,
    when(
      callProp("isFile"),
      pipe(
        ({ size }) => ({ size, start: file.start, end: file.end }),
        remaining,
      ),
    ),
    when(get("isFile"), undefined),
  );

const isFile = (body) => body instanceof ReadStream;

// { body, ContentLength } => a number of bytes, or undefined
export const lengthOf = switchCase(
  not(eq(get("ContentLength"), undefined)),
  get("ContentLength"),
  pipe(get("body"), isFile),
  pipe(get("body"), fileLength),
  undefined,
);

// S3 refuses a chunk of less than 8 KB, except the last one.
const SMALLEST = 64 * 1024;

// The stream is not closed when the request fails: as with the AWS SDK, it belongs to
// the caller.
const withoutReturn = (body) => ({
  [Symbol.asyncIterator]: pipe(
    () => body[Symbol.asyncIterator](),
    (iterator) => ({ next: () => iterator.next() }),
  ),
});

/* eslint-disable riocuru/no-imperative-control-flow, riocuru/no-mutable-binding, riocuru/no-strict-equality -- Generators, which read one chunk at a time. */
const toBlocks = async function* (body) {
  let chunks = [];
  let size = 0;
  for await (const chunk of withoutReturn(body)) {
    const bytes = Buffer.from(chunk);
    chunks.push(bytes);
    size += bytes.length;
    if (size >= SMALLEST) {
      yield Buffer.concat(chunks);
      chunks = [];
      size = 0;
    }
  }
  if (size > 0) {
    yield Buffer.concat(chunks);
  }
};

const toChunked = async function* ({ body, algorithms, algorithm }) {
  const hasher = createHasher({ algorithms, algorithm });
  for await (const block of toBlocks(body)) {
    hasher.update(block);
    yield Buffer.from(`${block.length.toString(16)}\r\n`);
    yield block;
    yield Buffer.from("\r\n");
  }
  yield Buffer.from(
    `0\r\n${checksumHeader(algorithm)}:${await hasher.digest("base64")}\r\n\r\n`,
  );
};
/* eslint-enable riocuru/no-imperative-control-flow, riocuru/no-mutable-binding, riocuru/no-strict-equality */

const toReadable = (chunks) => Readable.from(chunks, { objectMode: false });

const encodingOf = pipe(
  get("headers.content-encoding"),
  switchCase(Boolean, append(",aws-chunked"), "aws-chunked"),
);

const chunked = pipe(
  checkAlgorithm,
  assign({ encoding: encodingOf }),
  ({ headers, encoding, algorithms, algorithm, contentLength, body }) => ({
    headers: {
      ...headers,
      "content-encoding": encoding,
      "x-amz-sdk-checksum-algorithm": algorithm,
      "x-amz-decoded-content-length": String(contentLength),
      "x-amz-content-sha256": "STREAMING-UNSIGNED-PAYLOAD-TRAILER",
      "x-amz-trailer": checksumHeader(algorithm),
    },
    body: pipe({ body, algorithms, algorithm }, toChunked, toReadable),
  }),
);

const raw = ({ headers, contentLength, body }) => ({
  headers: {
    ...headers,
    "content-length": String(contentLength),
    "x-amz-content-sha256": "UNSIGNED-PAYLOAD",
  },
  body: pipe(body, toBlocks, toReadable),
});

// As the AWS SDK, ask S3 before sending a large object: it may refuse the request.
const LARGE = 2 * 1024 * 1024;

const askBefore = when(
  gte(get("contentLength"), LARGE),
  assign({
    headers: pipe(get("headers"), set("expect", "100-continue")),
  }),
);

// { headers, body, contentLength, algorithms, algorithm } => { headers, body }, where algorithm is
// undefined without a checksum to compute
export const encodeUpload = pipe(
  askBefore,
  switchCase(get("algorithm"), chunked, raw),
);
