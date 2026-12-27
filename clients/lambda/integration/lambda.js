import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { eq, get, pipe, tap } from "riocuru";
import {
  DeleteLayerVersion,
  GetFunction,
  GetLayerVersionByArn,
  lambda,
  ListTags,
  PublishLayerVersion,
} from "@grucloud/aws-client-lambda";
import { emulator } from "../../../test/emulator.js";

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
