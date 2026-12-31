import { createHash } from "node:crypto";
import { and, eq, get, isString, pipe, size, switchCase, when } from "riocuru";

// The key of a customer, for the objects that S3 encrypts with it: a text, bytes, or already
// in base64. As the AWS SDK does, it is sent in base64, with its MD5.

const BASE64 =
  /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;

const fromBase64 = (text) => Buffer.from(text, "base64");

const isEncoded = and(
  isString,
  (text) => BASE64.test(text),
  pipe(fromBase64, size, eq(32)),
);

const toBytes = switchCase(
  isEncoded,
  fromBase64,
  isString,
  (text) => Buffer.from(text),
  (value) => ArrayBuffer.isView(value),
  ({ buffer, byteOffset, byteLength }) =>
    Buffer.from(buffer, byteOffset, byteLength),
  (buffer) => Buffer.from(buffer),
);

const encode = (name) =>
  when(get(name), (input) =>
    pipe(input, get(name), toBytes, (bytes) => ({
      ...input,
      [name]: bytes.toString("base64"),
      [`${name}MD5`]: createHash("md5").update(bytes).digest("base64"),
    })),
  );

export const encodeCustomerKeys = pipe(
  encode("SSECustomerKey"),
  encode("CopySourceSSECustomerKey"),
);
