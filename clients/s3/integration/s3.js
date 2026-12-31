import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { callProp, eq, pipe, tap, get, pluck } from "riocuru";
import {
  s3,
  s3Presigner,
  CreateBucket,
  DeleteBucket,
  DeleteObject,
  DeleteObjects,
  GetObject,
  HeadObject,
  ListObjectsV2,
  PutObject,
} from "@grucloud/aws-client-s3";
import { emulator } from "../../../test/emulator.js";

const send = emulator(s3);
const presign = emulator(s3Presigner);
const Bucket = `client-${randomUUID()}`;
const Key = "dir/é a+b.txt";

const removeAll = () =>
  pipe(
    [{ Key }],
    (Objects) => send(DeleteObjects, { Bucket, Delete: { Objects } }),
    () => send(DeleteBucket, { Bucket }),
  );

test("S3 stores, reads, lists and deletes an object", (testContext) =>
  pipe(
    CreateBucket,
    (action) => send(action, { Bucket }),
    tap(() => testContext.after(removeAll)),
    () =>
      send(PutObject, {
        Bucket,
        Key,
        Body: "héllo",
        ContentType: "text/plain",
        ChecksumAlgorithm: "SHA256",
        Metadata: { name: "a" },
      }),
    () => send(GetObject, { Bucket, Key }),
    ({ Body, ContentType, Metadata }) =>
      assert.deepEqual(
        [new TextDecoder().decode(Body), ContentType, Metadata],
        ["héllo", "text/plain", { name: "a" }],
      ),
    () => presign(GetObject, { Bucket, Key }),
    fetch,
    callProp("text"),
    eq("héllo"),
    assert.ok,
    () => send(ListObjectsV2, { Bucket, Prefix: "dir/" }),
    get("Contents"),
    pluck("Key"),
    (keys) => assert.deepEqual(keys, [Key]),
    () => send(DeleteObject, { Bucket, Key }),
    () =>
      assert.rejects(send(GetObject, { Bucket, Key }), {
        name: "NoSuchKey",
      }),
    () => assert.rejects(send(HeadObject, { Bucket, Key }), /404/),
  ));
