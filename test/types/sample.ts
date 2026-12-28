// The test of the types compiles this file with the clients of aws-client, then with the ones of
// the AWS SDK. A line after @ts-expect-error has to be refused by both.
import { createReadStream } from "node:fs";
import type { Readable } from "node:stream";
import { Xxh64 } from "@aws-sdk/checksums/xxh";
import { ConfiguredRetryStrategy } from "@smithy/core/retry";
import {
  type AttributeValue,
  DynamoDBClient,
  PutItemCommand,
} from "@grucloud/aws-client-dynamodb/v3";
import { TooManyRequestsException } from "@grucloud/aws-client-account/v3";
import {
  type Instance,
  DescribeRegionsCommand,
  paginateDescribeInstances,
  EC2Client,
} from "@grucloud/aws-client-ec2/v3";
import {
  DynamoDBDocument,
  DynamoDBDocumentClient,
  GetCommand,
  NumberValue,
  paginateQuery,
  PutCommand,
} from "@grucloud/aws-client-dynamodb/document";
import { marshall, unmarshall } from "@grucloud/aws-client-dynamodb/util";
import {
  InvokeCommand,
  InvokeWithResponseStreamCommand,
  LambdaClient,
} from "@grucloud/aws-client-lambda/v3";
import {
  type _Object,
  BucketCannedACL,
  type BucketLocationConstraint,
  GetObjectCommand,
  NoSuchKey,
  PutObjectCommand,
  type PutObjectCommandInput,
  type PutObjectRequest,
  S3,
  S3Client,
  S3ServiceException,
  waitForBucketExists,
  waitUntilBucketExists,
  SelectObjectContentCommand,
} from "@grucloud/aws-client-s3/v3";
import {
  $Command,
  __Client,
  ListTopicsCommand,
  type ListTopicsCommandOutput,
  NotFoundException,
  PublishCommand,
  SNS,
  SNSClient,
} from "@grucloud/aws-client-sns/v3";

type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2
    ? true
    : false;

const isTrue = <T extends true>() => {};

export const settings = async () => {
  new SNSClient();
  new SNSClient({
    region: async () => "us-east-1",
    credentials: { accessKeyId: "id", secretAccessKey: "secret" },
    endpoint: "https://127.0.0.1:9297",
    maxAttempts: 5,
    ignoreConfiguredEndpointUrls: true,
    useFipsEndpoint: async () => true,
    useDualstackEndpoint: false,
    retryMode: "adaptive",
  });
  const patient = new SNSClient({
    retryStrategy: new ConfiguredRetryStrategy(5, (attempt) => attempt * 100),
  });
  await patient.config.retryStrategy();
  // @ts-expect-error -- a strategy needs its functions
  new SNSClient({ retryStrategy: {} });
  new S3Client({
    forcePathStyle: true,
    followRegionRedirects: true,
    useAccelerateEndpoint: true,
    requestChecksumCalculation: "WHEN_REQUIRED",
    checksumAlgorithms: { XXHASH64: Xxh64 },
  });
  // @ts-expect-error -- a region is a text
  new SNSClient({ region: 1 });
  // @ts-expect-error -- a setting which does not exist
  new SNSClient({ regoin: "us-east-1" });

  const client = new SNSClient({ region: "us-east-1" });
  const region: string = await client.config.region();
  const { accessKeyId } = await client.config.credentials({
    forceRefresh: true,
  });
  const isFips: boolean = await client.config.useFipsEndpoint();
  client.destroy();
  return [region, accessKeyId, isFips];
};

export const commands = async (client: SNSClient, s3: S3Client) => {
  const output = await client.send(new ListTopicsCommand({}), {
    abortSignal: AbortSignal.timeout(1000),
    requestTimeout: 1000,
  });
  isTrue<
    Equal<(typeof output)["$metadata"]["httpStatusCode"], number | undefined>
  >();
  const arns: (string | undefined)[] | undefined = output.Topics?.map(
    ({ TopicArn }) => TopicArn,
  );
  const same: ListTopicsCommandOutput = output;

  await client.send(new PublishCommand({ Message: "hello" }));
  // @ts-expect-error -- Message is required
  new PublishCommand({});
  // @ts-expect-error -- Message is a text
  new PublishCommand({ Message: 1 });
  // @ts-expect-error -- a member which does not exist
  new PublishCommand({ Message: "hello", Topic: "arn" });
  // @ts-expect-error -- the command of another service
  await s3.send(new PublishCommand({ Message: "hello" }));
  // @ts-expect-error -- the output has no Buckets
  output.Buckets;
  return { arns, same };
};

export const methods = async () => {
  const sns = new SNS({});
  const { Topics } = await sns.listTopics();
  const { MessageId } = await sns.publish({ Message: "hello" });
  // @ts-expect-error -- Message is required
  await sns.publish({});
  const s3 = new S3({});
  const { Contents = [] } = await s3.listObjectsV2({ Bucket: "bucket" });
  const objects: _Object[] = Contents;
  // @ts-expect-error -- the constraint does not exist
  const constraint: BucketLocationConstraint = "mars-1";
  return { Topics, MessageId, objects, constraint };
};

export const errors = (error: unknown) => {
  if (error instanceof NotFoundException) {
    isTrue<Equal<typeof error.name, "NotFoundException">>();
    isTrue<Equal<typeof error.$fault, "client">>();
    return error.message;
  }
  if (error instanceof NoSuchKey) {
    const base: S3ServiceException = error;
    return base.$metadata.requestId;
  }
  return new NotFoundException({ $metadata: {}, message: "not found" });
};

export const streams = async (client: S3Client) => {
  const target = { Bucket: "bucket", Key: "key" };
  const bodies: PutObjectCommandInput["Body"][] = [
    "text",
    new Uint8Array(),
    Buffer.from("text"),
    createReadStream("file"),
    new Blob([]),
    new ReadableStream(),
  ];
  await client.send(new PutObjectCommand({ ...target, Body: bodies[0] }));
  // @ts-expect-error -- a number is not a body
  new PutObjectCommand({ ...target, Body: 1 });
  // @ts-expect-error -- in the structure, a body is a stream
  const request: PutObjectRequest = { ...target, Body: "text" };
  const { Body, Expires } = await client.send(new GetObjectCommand(target));
  const expires: Date | undefined = Expires;
  const text: string | undefined = await Body?.transformToString();
  const bytes: Uint8Array | undefined = await Body?.transformToByteArray();
  const stream = Body as Readable;
  return { expires, text, bytes, stream, request };
};

export const payloads = async (client: LambdaClient) => {
  const { Payload } = await client.send(
    new InvokeCommand({ FunctionName: "name", Payload: "{}" }),
  );
  const text: string | undefined = Payload?.transformToString();
  const bytes: Uint8Array | undefined = Payload;
  return { text, bytes };
};

export const exceptions = () => {
  const $metadata = {};
  // @ts-expect-error -- message is required
  new TooManyRequestsException({ $metadata });
  // @ts-expect-error -- the AWS SDK does not keep the cause
  new TooManyRequestsException({ $metadata, message: "slow", cause: "quota" });
  const error = new TooManyRequestsException({ $metadata, message: "slow" });
  const throttling: boolean = error.$retryable.throttling;
  return { error, throttling };
};

export const unions = async (client: DynamoDBClient) => {
  const value: AttributeValue = { M: { list: { L: [{ N: "1" }] } } };
  // @ts-expect-error -- a number is a text
  const number: AttributeValue = { N: 1 };
  // @ts-expect-error -- one member only
  const both: AttributeValue = { S: "text", N: "1" };
  const text: string | undefined = value.S;
  await client.send(
    new PutItemCommand({ TableName: "table", Item: { id: value } }),
  );
  return { number, both, text };
};

export const middleware = (client: EC2Client) => {
  const command = new DescribeRegionsCommand({});
  command.middlewareStack.add(
    (next) => (args) =>
      next({
        ...args,
        input: { ...args.input, DryRun: true },
      }),
    { step: "initialize" },
  );
  client.middlewareStack.add(
    (next, context) => (args) => {
      const name: string | undefined = context.commandName;
      return next(args);
    },
    { step: "build", name: "audit" },
  );
  client.middlewareStack.remove("audit");
  return client.send(command);
};

export const pages = async (client: EC2Client) => {
  const instances: Instance[] = [];
  for await (const page of paginateDescribeInstances(
    { client, pageSize: 50 },
    {},
  )) {
    page.Reservations?.forEach((reservation) =>
      instances.push(...(reservation.Instances ?? [])),
    );
  }
  return instances;
};

export const waiters = async (client: S3Client) => {
  const input = { Bucket: "bucket" };
  const { state } = await waitUntilBucketExists(
    { client, maxWaitTime: 60 },
    input,
  );
  // @ts-expect-error -- maxWaitTime is required
  await waitUntilBucketExists({ client }, input);
  const { reason } = await waitForBucketExists(
    { client, maxWaitTime: 60 },
    input,
  );
  return { isDone: state === "SUCCESS", reason };
};

export const events = async (lambda: LambdaClient, s3: S3Client) => {
  const { EventStream, StatusCode } = await lambda.send(
    new InvokeWithResponseStreamCommand({ FunctionName: "name" }),
  );
  const chunks: Uint8Array[] = [];
  for await (const { PayloadChunk, InvokeComplete } of EventStream ?? []) {
    chunks.push(PayloadChunk?.Payload ?? new Uint8Array());
    const code: string | undefined = InvokeComplete?.ErrorCode;
    // @ts-expect-error -- the bytes are not text
    const text: string | undefined = PayloadChunk?.Payload;
    console.log(code, text);
  }
  const { Payload } = await s3.send(
    new SelectObjectContentCommand({
      Bucket: "bucket",
      Key: "key",
      Expression: "SELECT * FROM S3Object",
      ExpressionType: "SQL",
      InputSerialization: { CSV: {} },
      OutputSerialization: { JSON: {} },
    }),
  );
  for await (const { Stats } of Payload ?? []) {
    const scanned: number | undefined = Stats?.Details?.BytesScanned;
    console.log(scanned);
  }
  return { chunks, StatusCode };
};

export const documents = async (client: DynamoDBClient) => {
  const document = DynamoDBDocumentClient.from(client, {
    marshallOptions: { removeUndefinedValues: true },
  });
  await document.send(
    new PutCommand({
      TableName: "table",
      Item: { id: 1, tags: new Set(["a"]), price: NumberValue.from("1.10") },
    }),
  );
  // @ts-expect-error -- the key is missing
  new GetCommand({ TableName: "table" });
  const { Item } = await document.send(
    new GetCommand({ TableName: "table", Key: { id: 1 } }),
  );
  const id: number = Item?.id;
  for await (const { Items } of paginateQuery(
    { client: document },
    { TableName: "table" },
  )) {
    console.log(Items?.length);
  }
  const { Attributes } = await DynamoDBDocument.from({}).delete({
    TableName: "table",
    Key: { id },
  });
  const item: Record<string, AttributeValue> = marshall({ id });
  return { Attributes, item: unmarshall(item) };
};

export const withAgent = new S3Client({
  requestHandler: { connectionTimeout: 0, httpsAgent: { maxSockets: 200 } },
});

// The constants, and the base classes
const acl: BucketCannedACL = BucketCannedACL.private;
export const withAcl = new PutObjectCommand({
  Bucket: "b",
  Key: "k",
  ACL: acl,
});
export const isPrivate: Equal<typeof BucketCannedACL.private, "private"> = true;
// @ts-expect-error: not a constant
BucketCannedACL.nobody;
export const isCommand = withAcl instanceof $Command;
export const isClient = new SNSClient({}) instanceof __Client;
