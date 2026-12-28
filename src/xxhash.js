/* eslint-disable riocuru/no-imperative-control-flow, riocuru/no-mutable-binding, riocuru/no-strict-equality, riocuru/no-ternary, riocuru/no-block-arrow, riocuru/no-class, riocuru/no-multiple-params -- Loops over the bytes of the objects of S3. */
import { isEmpty, last } from "riocuru";
import { encode, toBytes } from "./crc.js";

// XXHASH64, XXHASH3 and XXHASH128, which Node.js does not have, without a seed. The loops use two
// halves of 32 bits, which are much faster than BigInt. The end of a hash uses BigInt.
// https://github.com/Cyan4973/xxHash/blob/dev/doc/xxhash_spec.md

const MASK = 0xffffffffffffffffn;

const P32_1 = 0x9e3779b1n;
const P32_2 = 0x85ebca77n;
const P32_3 = 0xc2b2ae3dn;
const P1 = 0x9e3779b185ebca87n;
const P2 = 0xc2b2ae3d27d4eb4fn;
const P3 = 0x165667b19e3779f9n;
const P4 = 0x85ebca77c2b2ae63n;
const P5 = 0x27d4eb2f165667c5n;
const MIX1 = 0x165667919e3779f9n;
const MIX2 = 0x9fb21c651e98df25n;

const low = (value) => Number(value & 0xffffffffn);
const high = (value) => Number((value >> 32n) & 0xffffffffn);

const multiply = (a, b) => (a * b) & MASK;
const rotate = (x, bits) => ((x << bits) | (x >> (64n - bits))) & MASK;
const shift = (x, bits) => x ^ (x >> bits);

const swap = (x, bytes = 8) => {
  const buffer = Buffer.alloc(8);
  buffer.writeBigUInt64LE(x);
  return buffer.readBigUInt64BE() >> BigInt(64 - 8 * bytes);
};

const avalanche64 = (x) =>
  shift(multiply(shift(multiply(shift(x, 33n), P2), 29n), P3), 32n);

const avalanche = (x) => shift(multiply(shift(x, 37n), MIX1), 32n);

// The high half of a product of 32 bits
const highProduct = (a, b) => {
  const a0 = a & 65535;
  const a1 = a >>> 16;
  const b0 = b & 65535;
  const b1 = b >>> 16;
  const first = a1 * b0;
  const second = a0 * b1;
  const middle = ((a0 * b0) >>> 16) + (first & 65535) + (second & 65535);
  return a1 * b1 + (first >>> 16) + (second >>> 16) + (middle >>> 16);
};

const toState = (values) =>
  Uint32Array.from(values.flatMap((value) => [low(value), high(value)]));

const valueAt = (state, index) =>
  (BigInt(state[2 * index + 1]) << 32n) | BigInt(state[2 * index]);

// Cuts the bytes in blocks. The last one, which may be full, stays in the buffer.
class Blocks {
  constructor({ size, state }) {
    this.state = toState(state);
    this.buffer = Buffer.alloc(size);
    this.buffered = 0;
    this.length = 0;
  }

  update(data) {
    const bytes = toBytes(data);
    const size = this.buffer.length;
    let start = 0;
    this.length += bytes.length;
    while (bytes.length - start > size - this.buffered) {
      if (this.buffered === 0) {
        this.block(bytes, start);
        start += size;
      } else {
        this.buffer.set(
          bytes.subarray(start, start + size - this.buffered),
          this.buffered,
        );
        start += size - this.buffered;
        this.buffered = 0;
        this.block(this.buffer, 0);
      }
    }
    this.buffer.set(bytes.subarray(start), this.buffered);
    this.buffered += bytes.length - start;
    return this;
  }

  digest(encoding) {
    const values = this.finish(this.buffer.subarray(0, this.buffered));
    const bytes = Buffer.alloc(8 * values.length);
    values.forEach((value, index) => bytes.writeBigUInt64BE(value, 8 * index));
    return encode({ bytes, encoding });
  }
}

const P1_LOW = low(P1);
const P1_HIGH = high(P1);
const P2_LOW = low(P2);
const P2_HIGH = high(P2);

const round64 = (accumulator, value) =>
  multiply(rotate((accumulator + multiply(value, P2)) & MASK, 31n), P1);

const ROTATIONS = [1n, 7n, 12n, 18n];

class XxHash64 extends Blocks {
  constructor() {
    super({ size: 32, state: [(P1 + P2) & MASK, P2, 0n, MASK - P1 + 1n] });
  }

  // round64 for 4 values of 8 bytes
  block(bytes, start) {
    const { state } = this;
    for (let i = 0; i < 8; i += 2) {
      const o = start + 4 * i;
      const x =
        (bytes[o] |
          (bytes[o + 1] << 8) |
          (bytes[o + 2] << 16) |
          (bytes[o + 3] << 24)) >>>
        0;
      const y =
        bytes[o + 4] |
        (bytes[o + 5] << 8) |
        (bytes[o + 6] << 16) |
        (bytes[o + 7] << 24);
      const sum = state[i] + (Math.imul(x, P2_LOW) >>> 0);
      const a = sum >>> 0;
      const b =
        (state[i + 1] +
          highProduct(x, P2_LOW) +
          Math.imul(x, P2_HIGH) +
          Math.imul(y, P2_LOW) +
          (sum > 0xffffffff ? 1 : 0)) >>>
        0;
      const c = ((a << 31) | (b >>> 1)) >>> 0;
      const d = (b << 31) | (a >>> 1);
      state[i] = Math.imul(c, P1_LOW);
      state[i + 1] =
        highProduct(c, P1_LOW) + Math.imul(c, P1_HIGH) + Math.imul(d, P1_LOW);
    }
  }

  merged() {
    const values = ROTATIONS.map((_, index) => valueAt(this.state, index));
    const sum = values.reduce(
      (total, value, index) => total + rotate(value, ROTATIONS[index]),
      0n,
    );
    return values.reduce(
      (hash, value) => (multiply(hash ^ round64(0n, value), P1) + P4) & MASK,
      sum & MASK,
    );
  }

  finish(rest) {
    let bytes = rest;
    if (bytes.length === 32) {
      this.block(bytes, 0);
      bytes = bytes.subarray(32);
    }
    let hash = this.length < 32 ? P5 : this.merged();
    hash = (hash + BigInt(this.length)) & MASK;
    let i = 0;
    for (; i + 8 <= bytes.length; i += 8) {
      hash ^= round64(0n, bytes.readBigUInt64LE(i));
      hash = (multiply(rotate(hash, 27n), P1) + P4) & MASK;
    }
    if (i + 4 <= bytes.length) {
      hash ^= multiply(BigInt(bytes.readUInt32LE(i)), P1);
      hash = (multiply(rotate(hash, 23n), P2) + P3) & MASK;
      i += 4;
    }
    for (; i < bytes.length; i++) {
      hash ^= multiply(BigInt(bytes[i]), P5);
      hash = multiply(rotate(hash, 11n), P1);
    }
    return [avalanche64(hash)];
  }
}

const SECRET = Buffer.from(
  "b8fe6c3923a44bbe7c01812cf721ad1cded46de9839097db7240a4a4b7b3671fcb79e64eccc0e578825ad07dccff7221b8084674f743248ee03590e6813a264c" +
    "3c2852bb91c300cb88d0658b1b532ea371644897a20df94e3819ef46a9deacd8a8fa763fe39c343ff9dcbbc7c70b4f1d8a51e04bcdb45931c89f7ec9d9787364" +
    "eac5ac8334d3ebc3c581a0fffa1363eb170ddd51b7f0da49d316552629d4689e2b16be587d47a1fc8ff8b8d17ad031ce45cb3a8f95160428afd7fbcabb4b407e",
  "hex",
);

const secret = (offset) => SECRET.readBigUInt64LE(offset);
const secret32 = (offset) => BigInt(SECRET.readUInt32LE(offset));

const secretWords = (offset) =>
  Uint32Array.from({ length: Math.floor((192 - offset) / 4) }, (_, index) =>
    SECRET.readUInt32LE(offset + 4 * index),
  );

const WORDS = secretWords(0);
const LAST_WORDS = secretWords(121);

const SCRAMBLE = Array.from({ length: 8 }, (_, index) =>
  secret(128 + 8 * index),
);

const STRIPE = 64;
const BLOCK = 1024;

const accumulate = ({ state, bytes, start, words, first }) => {
  for (let i = 0; i < 16; i += 2) {
    const o = start + 4 * i;
    const x =
      (bytes[o] |
        (bytes[o + 1] << 8) |
        (bytes[o + 2] << 16) |
        (bytes[o + 3] << 24)) >>>
      0;
    const y =
      (bytes[o + 4] |
        (bytes[o + 5] << 8) |
        (bytes[o + 6] << 16) |
        (bytes[o + 7] << 24)) >>>
      0;
    const a = (x ^ words[first + i]) >>> 0;
    const b = (y ^ words[first + i + 1]) >>> 0;
    const other = i ^ 2;
    const sum = state[other] + x;
    state[other] = sum;
    state[other + 1] += y + (sum > 0xffffffff ? 1 : 0);
    const product = state[i] + (Math.imul(a, b) >>> 0);
    state[i] = product;
    state[i + 1] += highProduct(a, b) + (product > 0xffffffff ? 1 : 0);
  }
};

const scramble = (state) => {
  for (let i = 0; i < 8; i++) {
    const value = (shift(valueAt(state, i), 47n) ^ SCRAMBLE[i]) * P32_1;
    state[2 * i] = low(value);
    state[2 * i + 1] = high(value);
  }
};

const foldProduct = (a, b) => {
  const product = a * b;
  return (product & MASK) ^ (product >> 64n);
};

const mix = (bytes, offset, at) =>
  foldProduct(
    bytes.readBigUInt64LE(offset) ^ secret(at),
    bytes.readBigUInt64LE(offset + 8) ^ secret(at + 8),
  );

const sumAt = (bytes, offset) =>
  (bytes.readBigUInt64LE(offset) + bytes.readBigUInt64LE(offset + 8)) & MASK;

// 1 to 3 bytes
const combine = (bytes) =>
  BigInt(last(bytes)) |
  (BigInt(bytes.length) << 8n) |
  (BigInt(bytes[0]) << 16n) |
  (BigInt(bytes[bytes.length >> 1]) << 24n);

class XxHash3 extends Blocks {
  constructor() {
    super({ size: BLOCK, state: [P32_3, P1, P2, P3, P4, P32_2, P5, P32_1] });
    this.tail = Buffer.alloc(STRIPE);
  }

  stripes({ bytes, start, count }) {
    for (let n = 0; n < count; n++) {
      accumulate({
        state: this.state,
        bytes,
        start: start + n * STRIPE,
        words: WORDS,
        first: 2 * n,
      });
    }
  }

  block(bytes, start) {
    this.stripes({ bytes, start, count: BLOCK / STRIPE });
    scramble(this.state);
    this.tail.set(bytes.subarray(start + BLOCK - STRIPE, start + BLOCK));
  }

  finishLong(rest) {
    this.stripes({
      bytes: rest,
      start: 0,
      count: Math.floor((rest.length - 1) / STRIPE),
    });
    accumulate({
      state: this.state,
      bytes: Buffer.concat([this.tail, rest]).subarray(-STRIPE),
      start: 0,
      words: LAST_WORDS,
      first: 0,
    });
  }

  merge(initial, offset) {
    let sum = initial;
    for (let i = 0; i < 8; i += 2) {
      sum += foldProduct(
        valueAt(this.state, i) ^ secret(offset + 8 * i),
        valueAt(this.state, i + 1) ^ secret(offset + 8 * i + 8),
      );
    }
    return avalanche(sum & MASK);
  }

  finish(rest) {
    const size = BigInt(this.length);
    if (this.length > 240) {
      this.finishLong(rest);
      return this.long(size);
    }
    if (this.length > 16) {
      return this.medium(rest, size);
    }
    if (this.length > 8) {
      return this.upTo16(rest, size);
    }
    if (this.length > 3) {
      return this.upTo8(rest, size);
    }
    return isEmpty(rest) ? this.empty() : this.upTo3(combine(rest));
  }
}

class XxHash3Of64 extends XxHash3 {
  empty() {
    return [avalanche64(secret(56) ^ secret(64))];
  }

  upTo3(combined) {
    return [avalanche64(secret32(0) ^ secret32(4) ^ combined)];
  }

  upTo8(bytes, size) {
    const value =
      BigInt(bytes.readUInt32LE(bytes.length - 4)) |
      (BigInt(bytes.readUInt32LE(0)) << 32n);
    const keyed = value ^ secret(8) ^ secret(16);
    const mixed = multiply(
      keyed ^ rotate(keyed, 49n) ^ rotate(keyed, 24n),
      MIX2,
    );
    return [shift(multiply(mixed ^ ((mixed >> 35n) + size), MIX2), 28n)];
  }

  upTo16(bytes, size) {
    const start = bytes.readBigUInt64LE(0) ^ secret(24) ^ secret(32);
    const end =
      bytes.readBigUInt64LE(bytes.length - 8) ^ secret(40) ^ secret(48);
    return [
      avalanche((size + swap(start) + end + foldProduct(start, end)) & MASK),
    ];
  }

  medium(bytes, size) {
    const { length } = bytes;
    let sum = size * P1;
    if (length <= 128) {
      for (let i = 0; i <= (length - 1) >> 5; i++) {
        sum += mix(bytes, 16 * i, 32 * i);
        sum += mix(bytes, length - 16 * (i + 1), 32 * i + 16);
      }
      return [avalanche(sum & MASK)];
    }
    for (let i = 0; i < 8; i++) {
      sum += mix(bytes, 16 * i, 16 * i);
    }
    sum = avalanche(sum & MASK);
    for (let i = 8; i < length >> 4; i++) {
      sum += mix(bytes, 16 * i, 16 * (i - 8) + 3);
    }
    return [avalanche((sum + mix(bytes, length - 16, 119)) & MASK)];
  }

  long(size) {
    return [this.merge(multiply(size, P1), 11)];
  }
}

// Two halves: the high one first
class XxHash3Of128 extends XxHash3 {
  empty() {
    return [
      avalanche64(secret(80) ^ secret(88)),
      avalanche64(secret(64) ^ secret(72)),
    ];
  }

  upTo3(combined) {
    const swapped = swap(combined, 4);
    const rotated = ((swapped << 13n) | (swapped >> 19n)) & 0xffffffffn;
    return [
      avalanche64(secret32(8) ^ secret32(12) ^ rotated),
      avalanche64(secret32(0) ^ secret32(4) ^ combined),
    ];
  }

  upTo8(bytes, size) {
    const value =
      BigInt(bytes.readUInt32LE(0)) |
      (BigInt(bytes.readUInt32LE(bytes.length - 4)) << 32n);
    const product = (value ^ secret(16) ^ secret(24)) * (P1 + (size << 2n));
    const first = product & MASK;
    const second = ((product >> 64n) + (first << 1n)) & MASK;
    const mixed = multiply(shift(first ^ (second >> 3n), 35n), MIX2);
    return [avalanche(second), shift(mixed, 28n)];
  }

  upTo16(bytes, size) {
    const start = bytes.readBigUInt64LE(0);
    const end = bytes.readBigUInt64LE(bytes.length - 8);
    const product = (start ^ end ^ secret(32) ^ secret(40)) * P1;
    const keyed = end ^ secret(48) ^ secret(56);
    const second =
      ((product >> 64n) + keyed + (keyed & 0xffffffffn) * (P32_2 - 1n)) & MASK;
    const first = ((product & MASK) + ((size - 1n) << 54n)) & MASK;
    const last = (first ^ swap(second)) * P2;
    return [
      avalanche(((last >> 64n) + second * P2) & MASK),
      avalanche(last & MASK),
    ];
  }

  medium(bytes, size) {
    const { length } = bytes;
    let first = multiply(size, P1);
    let second = 0n;
    const mixBoth = (a, b, at) => {
      first = ((first + mix(bytes, a, at)) & MASK) ^ sumAt(bytes, b);
      second = ((second + mix(bytes, b, at + 16)) & MASK) ^ sumAt(bytes, a);
    };
    if (length <= 128) {
      for (let i = (length - 1) >> 5; i >= 0; i--) {
        mixBoth(16 * i, length - 16 * (i + 1), 32 * i);
      }
    } else {
      for (let i = 0; i < 4; i++) {
        mixBoth(32 * i, 32 * i + 16, 32 * i);
      }
      first = avalanche(first);
      second = avalanche(second);
      for (let i = 4; i < length >> 5; i++) {
        mixBoth(32 * i, 32 * i + 16, 32 * (i - 4) + 3);
      }
      mixBoth(length - 16, length - 32, 103);
    }
    return [
      (MASK + 1n - avalanche((first * P1 + second * P4 + size * P2) & MASK)) &
        MASK,
      avalanche((first + second) & MASK),
    ];
  }

  long(size) {
    return [
      this.merge(MASK ^ multiply(size, P2), 117),
      this.merge(multiply(size, P1), 11),
    ];
  }
}

export const xxhash64 = () => new XxHash64();

export const xxhash3 = () => new XxHash3Of64();

export const xxhash128 = () => new XxHash3Of128();
