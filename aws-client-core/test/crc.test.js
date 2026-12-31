import assert from "node:assert/strict";
import { test } from "node:test";
import { forEach, get, map, pipe } from "riocuru";
import { crc32, crc32c, crc64nvme } from "../crc.js";
import { expect } from "../../test/mock.js";

const digestOf = (chunks) => (create) =>
  chunks
    .reduce((crc, chunk) => crc.update(Buffer.from(chunk)), create())
    .digest("hex");

// The check values of the catalogue of CRC, for "123456789"
const CHECKS = ["cbf43926", "e3069283", "ae8b14860a799888"];

test("the CRC are the same however the bytes are cut", () =>
  pipe(
    [["123456789"], ["1", "23456789"], ["12345678", "", "9"]],
    map((chunks) => pipe([crc32, crc32c, crc64nvme], map(digestOf(chunks)))),
    forEach(expect(CHECKS)),
  ));

const TEXT = "héllo wörld, 123456789 €";

const BYTES = Buffer.from(TEXT.padEnd(64));

const hexOf = (data) => (create) => create().update(data).digest("hex");

const CREATORS = [crc32, crc32c, crc64nvme];

test("a string is read in UTF-8, as createHash does", () =>
  pipe(
    CREATORS,
    map(hexOf(TEXT)),
    expect(CREATORS.map(hexOf(Buffer.from(TEXT)))),
  ));

test("a view is read by its bytes, as createHash does", () =>
  pipe(
    BYTES,
    (bytes) => new Uint8Array(bytes),
    get("buffer"),
    (buffer) => [new Uint16Array(buffer), new DataView(buffer)],
    map((view) => pipe(CREATORS, map(hexOf(view)))),
    forEach(expect(CREATORS.map(hexOf(BYTES)))),
  ));

test("data which is not bytes is refused, as createHash does", () =>
  pipe(
    CREATORS,
    forEach((create) =>
      assert.throws(() => create().update(new ArrayBuffer(8)), TypeError),
    ),
  ));

test("a digest without an encoding is a buffer", () =>
  pipe(
    CREATORS,
    map((create) => create().update("123456789").digest()),
    expect(CHECKS.map((check) => Buffer.from(check, "hex"))),
  ));
