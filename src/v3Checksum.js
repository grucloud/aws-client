import { createHash } from "node:crypto";
import {
  all,
  and,
  assign,
  callProp,
  eq,
  find,
  get,
  identity,
  isIn,
  keys,
  not,
  or,
  pipe,
  prepend,
  reject,
  switchCase,
  tap,
  unless,
  when,
} from "riocuru";
import { crc32, crc32c, crc64nvme } from "./crc.js";

// Compares the bytes that S3 sends with the checksum of the object, as the AWS SDK does.

const hash = (name) => () => createHash(name);

// The first one of the answer is used. XXHASH is not supported.
const ALGORITHMS = {
  SHA256: hash("sha256"),
  SHA1: hash("sha1"),
  CRC32: crc32,
  CRC32C: crc32c,
  CRC64NVME: crc64nvme,
  SHA512: hash("sha512"),
  MD5: hash("md5"),
};

export const checksumHeader = switchCase(
  eq("MD5"),
  "content-md5",
  pipe(callProp("toLowerCase"), prepend("x-amz-checksum-")),
);

// The ones that the AWS SDK computes
const REQUEST_ALGORITHMS = ["CRC32", "CRC32C", "CRC64NVME", "SHA1", "SHA256"];

const unsupported = ({ algorithm }) =>
  reject(
    new Error(
      `The checksum algorithm "${algorithm}" is not supported by the client.` +
        ` Select one of ${REQUEST_ALGORITHMS}.`,
    ),
  );

export const checkAlgorithm = unless(
  pipe(get("algorithm"), isIn([...REQUEST_ALGORITHMS, "MD5"])),
  unsupported,
);

export const createHasher = (algorithm) => ALGORITHMS[algorithm]();

// { algorithm: "CRC32", body } => { "x-amz-checksum-crc32": "NSRBwg==" }
export const computeChecksum = pipe(checkAlgorithm, ({ algorithm, body }) => ({
  [checksumHeader(algorithm)]: createHasher(algorithm)
    .update(Buffer.from(body))
    .digest("base64"),
}));

const MODE = "ChecksumMode:x-amz-checksum-mode";

// HeadObject has this mode too, but nothing to verify.
const canVerify = and(
  eq(get(["operation", "schema", "input", "headers", MODE]), 0),
  eq(get("operation.schema.output.payload.1"), 4),
);

// S3 only gives the checksum when the request asks for it.
export const askChecksum = when(
  and(
    canVerify,
    eq(get("checksumValidation"), "WHEN_SUPPORTED"),
    not(get("input.ChecksumMode")),
  ),
  assign({ input: ({ input }) => ({ ...input, ChecksumMode: "ENABLED" }) }),
);

// "Q2hlY2tzdW0=-3" is a checksum of the checksums of 3 parts, not of the bytes.
const isComposite = callProp("match", /-[1-9]\d*$/);

const isUsable = (output) =>
  pipe((name) => output["Checksum" + name], and(Boolean, not(isComposite)));

const findAlgorithm = (output) =>
  pipe(ALGORITHMS, keys, find(isUsable(output)));

// fetch gives the decompressed bytes: the checksum is for the compressed ones.
const isDecoded = and(
  not(get("isRaw")),
  pipe(
    get("output.ContentEncoding", ""),
    callProp("match", /gzip|deflate|compress|br|zstd/i),
  ),
);

const refuse = ({ name, expected, received }) =>
  reject(
    new Error(
      `Checksum mismatch: expected "${expected}" but received "${received}"` +
        ` in response header "x-amz-checksum-${name.toLowerCase()}".`,
    ),
  );

const compare = pipe(
  assign({ received: ({ hasher }) => hasher.digest("base64") }),
  unless(eq(get("expected"), get("received")), refuse),
);

const verifyChunk = (context) =>
  tap(
    switchCase(
      get("done"),
      () => compare(context),
      ({ value }) => {
        context.hasher.update(value);
      },
    ),
  );

const verifyIterator = ({ iterator, ...context }) => ({
  next: pipe(() => iterator.next(), verifyChunk(context)),
  return: () => iterator.return(),
});

const verifyChunks = ({ name, output }) =>
  pipe(ALGORITHMS, get([name]), (create) => (chunks) => ({
    [Symbol.asyncIterator]: () =>
      pipe(
        chunks,
        all({
          name: () => name,
          expected: () => output["Checksum" + name],
          hasher: () => create(),
          iterator: callProp(Symbol.asyncIterator),
        }),
        verifyIterator,
      ),
  }));

// { input, output, isRaw } => a function which adds the verification to the chunks
export const verifier = pipe(
  assign({ name: pipe(get("output"), findAlgorithm) }),
  switchCase(
    or(
      not(eq(get("input.ChecksumMode"), "ENABLED")),
      isDecoded,
      not(get("name")),
    ),
    () => identity,
    verifyChunks,
  ),
);
