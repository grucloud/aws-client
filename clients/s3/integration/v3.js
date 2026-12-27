import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Readable } from "node:stream";
import test from "node:test";
import { callProp, first, forEach, get, map, pipe, pluck } from "riocuru";
import {
  paginateListObjectsV2,
  S3,
  waitUntilBucketExists,
  waitUntilBucketNotExists,
} from "@grucloud/aws-client-s3/v3";
import { emulatorClient } from "../../../test/emulator.js";
import { expect } from "../../../test/mock.js";

const Bucket = "client-" + randomUUID();

const CHUNKS = Array.from({ length: 300 }, (_, index) =>
  Buffer.alloc(1000, String(index % 10)),
);

const KEYS = ["a", "b", "c"];

const CONTENT = Buffer.concat(CHUNKS);

const client = emulatorClient(S3);

const INPUT = { Bucket };

const createBucket = (input) => client.createBucket(input);

const deleteBucket = (input) => client.deleteBucket(input);

const getObject = (input) => client.getObject(input);

const isContent = (bytes) => CONTENT.equals(bytes);

const WAIT = { client, minDelay: 0.1, maxDelay: 1, maxWaitTime: 20 };

const upload = (Key) =>
  client.putObject({
    Bucket,
    Key,
    Body: Readable.from(CHUNKS),
    ContentLength: CONTENT.length,
  });

const readObject = pipe(
  (Key) => ({ Bucket, Key }),
  getObject,
  get("Body"),
  callProp("transformToByteArray"),
);

const readPages = pipe(
  () => paginateListObjectsV2({ client, pageSize: 2 }, { Bucket }),
  Array.fromAsync,
);

const removeAll = pipe(
  () => KEYS,
  forEach((Key) => client.deleteObject({ Bucket, Key })),
  () => INPUT,
  deleteBucket,
);

test("S3 receives streams, gives pages, and is waited for", () =>
  pipe(
    INPUT,
    createBucket,
    () => waitUntilBucketExists(WAIT, { Bucket }),
    () => KEYS,
    forEach(upload),
    first,
    readObject,
    isContent,
    assert.ok,
    readPages,
    map(pipe(get("Contents"), pluck("Key"))),
    expect([["a", "b"], ["c"]]),
    removeAll,
    () => waitUntilBucketNotExists(WAIT, { Bucket }),
    get("state"),
    expect("SUCCESS"),
  ));
