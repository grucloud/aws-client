import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { all, eq, filter, get, last, pipe, pluck, tap } from "riocuru";
import {
  CreateFunction,
  DeleteFunction,
  DeleteLayerVersion,
  GetFunction,
  GetLayerVersionByArn,
  InvokeWithResponseStream,
  lambda,
  ListTags,
  PublishLayerVersion,
} from "@grucloud/aws-client-lambda";
import {
  LambdaClient,
  waitUntilFunctionActiveV2,
} from "@grucloud/aws-client-lambda/v3";
import { emulator, emulatorClient } from "../../../test/emulator.js";

const send = emulator(lambda);

const LayerName = "client-" + randomUUID();

// An empty zip file
const ZipFile = Uint8Array.of(80, 75, 5, 6, ...Array(18).fill(0));

const deleteLayer = ({ Version: VersionNumber }) =>
  send(DeleteLayerVersion, { LayerName, VersionNumber });

test("Lambda publishes a layer, and reads it by its ARN", (testContext) =>
  pipe(
    PublishLayerVersion,
    (action) => send(action, { LayerName, Content: { ZipFile } }),
    tap((layer) => testContext.after(() => deleteLayer(layer))),
    get("LayerVersionArn"),
    (Arn) => send(GetLayerVersionByArn, { Arn }),
    eq(get("Version"), 1),
    assert.ok,
  ));

const notFound = { name: "ResourceNotFoundException" };

test("Lambda gives the name of an error", () =>
  assert.rejects(send(GetFunction, { FunctionName: "missing" }), notFound));

// The path is signed with its encoded ARN.
test("Lambda accepts the signature of an ARN in the path", () =>
  pipe("arn:aws:lambda:us-east-1:000000000000:function:missing", (Resource) =>
    assert.rejects(send(ListTags, { Resource }), notFound),
  ));

// A zip file with index.mjs:
// export const handler = awslambda.streamifyResponse(async (event, stream) => {
//   stream.write("one ");
//   stream.end("two");
// });
const STREAMING_CODE =
  "UEsDBBQAAAAIAACon1v0w52SZAAAAHoAAAAJAAAAaW5kZXgubWpzNYpbCsIwEEW3cslXAtINlLoIdzA2V1poJyUzGI" +
  "u4dy3q53nwsZXqGIuaYxLNCysGSLNF1muWzrxS1vm2X2jb52IU23VE5J3qJ3x7wnDG8wddq7MzhqJESP3fUnMM3sqh" +
  "Xql/A1BLAQIeAxQAAAAIAACon1v0w52SZAAAAHoAAAAJAAAAAAAAAAEAAACkgQAAAABpbmRleC5tanNQSwUGAAAAAA" +
  "EAAQA3AAAAiwAAAAAA";

const FunctionName = "client-" + randomUUID();

const streamingFunction = {
  FunctionName,
  Runtime: "nodejs22.x",
  Handler: "index.handler",
  Role: "arn:aws:iam::000000000000:role/client",
  Code: { ZipFile: Uint8Array.fromBase64(STREAMING_CODE) },
};

const invokeStream = () =>
  send(InvokeWithResponseStream, { FunctionName, Payload: "{}" });

const decode = (chunks) => Buffer.concat(chunks).toString();

const createFunction = () => send(CreateFunction, streamingFunction);

const deleteFunction = () => send(DeleteFunction, { FunctionName });

const waitForFunction = () =>
  waitUntilFunctionActiveV2(
    { client: emulatorClient(LambdaClient), maxWaitTime: 30, minDelay: 1 },
    { FunctionName },
  );

test("Lambda gives an answer in several parts", (testContext) =>
  pipe(
    {},
    createFunction,
    tap(() => testContext.after(deleteFunction)),
    waitForFunction,
    invokeStream,
    get("EventStream"),
    Array.fromAsync,
    all({
      text: pipe(pluck("PayloadChunk.Payload"), filter(Boolean), decode),
      last,
    }),
    (answer) =>
      assert.deepEqual(answer, {
        text: "one two",
        last: { InvokeComplete: {} },
      }),
  ));
