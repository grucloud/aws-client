/* eslint-disable riocuru/no-imperative-control-flow, riocuru/no-mutable-binding, riocuru/no-strict-equality, riocuru/no-ternary, riocuru/no-block-arrow, riocuru/no-class -- Loops over each byte of the objects of S3. */
import * as zlib from "node:zlib";
import { isString } from "riocuru";

// The CRC that Node.js does not have, on 64 bits in two halves: a CRC on 32 bits has
// a high half which stays at 0. 8 bytes are read at a time, with a table for each.

const toTables = (polynomial) => {
  const low = new Int32Array(8 * 256);
  const high = new Int32Array(8 * 256);
  for (let byte = 0; byte < 256; byte++) {
    let crc = BigInt(byte);
    for (let bit = 0; bit < 8; bit++) {
      crc = crc & 1n ? (crc >> 1n) ^ polynomial : crc >> 1n;
    }
    low[byte] = Number(BigInt.asIntN(32, crc));
    high[byte] = Number(BigInt.asIntN(32, crc >> 32n));
  }
  for (let index = 256; index < 8 * 256; index++) {
    const previousLow = low[index - 256];
    const previousHigh = high[index - 256];
    const byte = previousLow & 255;
    low[index] = ((previousLow >>> 8) | (previousHigh << 24)) ^ low[byte];
    high[index] = (previousHigh >>> 8) ^ high[byte];
  }
  return { low, high };
};

// The same input and output as createHash: a string is in UTF-8, and a digest without an
// encoding is a buffer.
export const toBytes = (data) =>
  isString(data)
    ? Buffer.from(data)
    : data instanceof Uint8Array
      ? data
      : Buffer.from(data.buffer, data.byteOffset, data.byteLength);

export const encode = ({ bytes, encoding }) =>
  encoding ? bytes.toString(encoding) : bytes;

class Crc {
  constructor({ tables, size }) {
    this.tables = tables;
    this.size = size;
    this.low = -1;
    this.high = size === 8 ? -1 : 0;
  }

  update(data) {
    const bytes = toBytes(data);
    const { low, high } = this.tables;
    const end = bytes.length - (bytes.length % 8);
    let a = this.low;
    let b = this.high;
    let i = 0;
    for (; i < end; i += 8) {
      a ^=
        bytes[i] |
        (bytes[i + 1] << 8) |
        (bytes[i + 2] << 16) |
        (bytes[i + 3] << 24);
      b ^=
        bytes[i + 4] |
        (bytes[i + 5] << 8) |
        (bytes[i + 6] << 16) |
        (bytes[i + 7] << 24);
      const i7 = 1792 + (a & 255);
      const i6 = 1536 + ((a >>> 8) & 255);
      const i5 = 1280 + ((a >>> 16) & 255);
      const i4 = 1024 + (a >>> 24);
      const i3 = 768 + (b & 255);
      const i2 = 512 + ((b >>> 8) & 255);
      const i1 = 256 + ((b >>> 16) & 255);
      const i0 = b >>> 24;
      a =
        low[i7] ^
        low[i6] ^
        low[i5] ^
        low[i4] ^
        low[i3] ^
        low[i2] ^
        low[i1] ^
        low[i0];
      b =
        high[i7] ^
        high[i6] ^
        high[i5] ^
        high[i4] ^
        high[i3] ^
        high[i2] ^
        high[i1] ^
        high[i0];
    }
    for (; i < bytes.length; i++) {
      const byte = (a ^ bytes[i]) & 255;
      a = ((a >>> 8) | (b << 24)) ^ low[byte];
      b = (b >>> 8) ^ high[byte];
    }
    this.low = a;
    this.high = b;
    return this;
  }

  digest(encoding) {
    const bytes = Buffer.alloc(8);
    bytes.writeInt32BE(~this.high, 0);
    bytes.writeInt32BE(~this.low, 4);
    return encode({ bytes: bytes.subarray(8 - this.size), encoding });
  }
}

// The tables are only computed for an object with this checksum.
const creator =
  ({ polynomial, size, state = {} }) =>
  () =>
    new Crc({ tables: (state.tables ??= toTables(polynomial)), size });

export const crc32c = creator({ polynomial: 0x82f63b78n, size: 4 });

export const crc64nvme = creator({ polynomial: 0x9a6c9329ac4bc9b5n, size: 8 });

class NodeCrc32 {
  value = 0;

  update(bytes) {
    this.value = zlib.crc32(bytes, this.value);
    return this;
  }

  digest(encoding) {
    const bytes = Buffer.alloc(4);
    bytes.writeUInt32BE(this.value);
    return encode({ bytes, encoding });
  }
}

export const crc32 = () => new NodeCrc32();
