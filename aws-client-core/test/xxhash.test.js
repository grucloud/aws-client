import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { describe, test } from "node:test";
import { Xxh3_128, Xxh3_64, Xxh64 } from "@aws-sdk/checksums/xxh";
import {
  all,
  assign,
  callProp,
  forEach,
  map,
  pipe,
  reduce,
  tap,
} from "riocuru";
import { expect } from "../../test/mock.js";
import { xxhash128, xxhash3, xxhash64 } from "../xxhash.js";

const ALGORITHMS = [
  { name: "XXHASH64", create: xxhash64, Sdk: Xxh64 },
  { name: "XXHASH3", create: xxhash3, Sdk: Xxh3_64 },
  { name: "XXHASH128", create: xxhash128, Sdk: Xxh3_128 },
];

// Each length has its own steps up to 240 bytes. The bytes are then read by 32, 64 or 1024.
const LENGTHS = [
  ...Array(300).keys(),
  1023,
  1024,
  1025,
  1087,
  1088,
  1089,
  2048,
  2049,
  5000,
];

// The same bytes for each run, without a pattern
const BYTES = createHash("shake256", { outputLength: 5000 })
  .update("a")
  .digest();

const sdkDigest = pipe(
  ({ Sdk, bytes }) => ({ checksum: new Sdk(), bytes }),
  tap(({ checksum, bytes }) => checksum.update(bytes)),
  ({ checksum }) => checksum.digest(),
  Buffer.from,
  callProp("toString", "hex"),
);

const ownDigest = ({ create, bytes }) => create().update(bytes).digest("hex");

const sameDigest = (algorithm) => (length) =>
  pipe(
    algorithm,
    assign({ bytes: () => BYTES.subarray(0, length) }),
    all({ expected: sdkDigest, actual: ownDigest }),
    ({ expected, actual }) => assert.equal(actual, expected, `${length} bytes`),
  );

const CUTS = [1, 31, 33, 700, 1024, 1500];

const toPieces = (size) =>
  Array.from({ length: Math.ceil(BYTES.length / size) }, (_, index) =>
    BYTES.subarray(index * size, (index + 1) * size),
  );

const inPieces = ({ create }) =>
  pipe(
    toPieces,
    reduce(
      (hash, piece) => hash.update(piece),
      () => create(),
    ),
    callProp("digest", "hex"),
  );

const testAlgorithm = (algorithm) =>
  describe(algorithm.name, () => {
    test("is the one of the AWS SDK for any length", () =>
      pipe(LENGTHS, forEach(sameDigest(algorithm))));

    test("is the same however the bytes are cut", () =>
      pipe(
        CUTS,
        map(inPieces(algorithm)),
        forEach(expect(algorithm.create().update(BYTES).digest("hex"))),
      ));
  });

ALGORITHMS.forEach(testAlgorithm);
