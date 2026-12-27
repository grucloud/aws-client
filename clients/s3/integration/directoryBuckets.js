import test from "node:test";
import { callProp, eq, filter, get, pipe, pluck, size, tap } from "riocuru";
import { S3 } from "@grucloud/aws-client-s3/v3";
import { emulatorClient } from "../../../test/emulator.js";
import { expect } from "../../../test/mock.js";

const Bucket = `client-${Date.now()}--use1-az4--x-s3`;

const object = { Bucket, Key: "key" };

const client = emulatorClient(S3);

const createBucket = () =>
  client.createBucket({
    Bucket,
    CreateBucketConfiguration: {
      Location: { Type: "AvailabilityZone", Name: "use1-az4" },
      Bucket: { Type: "Directory", DataRedundancy: "SingleAvailabilityZone" },
    },
  });

const deleteBucket = () => client.deleteBucket({ Bucket });

const deleteObject = () => client.deleteObject(object);

const putObject = () => client.putObject({ ...object, Body: "text" });

const readObject = pipe(
  () => client.getObject(object),
  get("Body"),
  callProp("transformToString"),
);

const listBuckets = () => client.listDirectoryBuckets({});

const countBuckets = pipe(
  listBuckets,
  get("Buckets"),
  pluck("Name"),
  filter(eq(Bucket)),
  size,
);

test("S3 keeps an object in a directory bucket", (testContext) =>
  pipe(
    {},
    createBucket,
    tap(() => testContext.after(deleteBucket)),
    countBuckets,
    expect(1),
    putObject,
    readObject,
    expect("text"),
    deleteObject,
  ));
