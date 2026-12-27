import { test } from "node:test";
import { forEach, map, pipe } from "riocuru";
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
