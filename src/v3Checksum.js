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
  keys,
  map,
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
import { xxhash128, xxhash3, xxhash64 } from "./xxhash.js";

// Compares the bytes that S3 sends with the checksum of the object, as the AWS SDK does.

const hash = (name) => () => createHash(name);

// The first one of the answer is used, in the order of the AWS SDK.
const ALGORITHMS = {
  SHA256: hash("sha256"),
  SHA1: hash("sha1"),
  CRC32: crc32,
  CRC32C: crc32c,
  CRC64NVME: crc64nvme,
  SHA512: hash("sha512"),
  MD5: hash("md5"),
  XXHASH64: xxhash64,
  XXHASH3: xxhash3,
  XXHASH128: xxhash128,
};

// A class for the AWS SDK: update(bytes), then digest(), which may be a promise
const fromChecksum = (checksum) => ({
  update(bytes) {
    checksum.update(bytes);
    return this;
  },
  digest: (encoding) =>
    pipe(
      () => checksum.digest(),
      Buffer.from,
      callProp("toString", encoding),
    )(),
});

const fromClass = (Checksum) => pipe(() => new Checksum(), fromChecksum);

// The option checksumAlgorithms of a client: { XXHASH64: class }
export const toAlgorithms = pipe(map(fromClass), (own) => ({
  ...ALGORITHMS,
  ...own,
}));

export const checksumHeader = switchCase(
  eq("MD5"),
  "content-md5",
  pipe(callProp("toLowerCase"), prepend("x-amz-checksum-")),
);

const unsupported = ({ algorithms, algorithm }) =>
  reject(
    new Error(
      `The checksum algorithm "${algorithm}" is not supported by the client.` +
        ` Select one of ${keys(algorithms)}, or provide an implementation to` +
        ` the client constructor checksumAlgorithms field.`,
    ),
  );

export const checkAlgorithm = unless(
  ({ algorithms, algorithm }) => Object.hasOwn(algorithms, algorithm),
  unsupported,
);

export const createHasher = ({ algorithms, algorithm }) =>
  algorithms[algorithm]();

// { algorithms, algorithm: "CRC32", body } => { "x-amz-checksum-crc32": "NSRBwg==" }
export const computeChecksum = pipe(
  checkAlgorithm,
  assign({
    digest: ({ body, ...options }) =>
      createHasher(options).update(Buffer.from(body)).digest("base64"),
  }),
  ({ algorithm, digest }) => ({ [checksumHeader(algorithm)]: digest }),
);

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

const findAlgorithm = ({ algorithms, output }) =>
  pipe(algorithms, keys, find(isUsable(output)));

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

const verifyChunks = ({ algorithms, name, output }) =>
  pipe(algorithms, get([name]), (create) => (chunks) => ({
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

// { algorithms, input, output, isRaw } => a function which adds the verification to the chunks
export const verifier = pipe(
  assign({ name: findAlgorithm }),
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
