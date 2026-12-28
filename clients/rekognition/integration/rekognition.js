import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { rekognition, ListCollections } from "@grucloud/aws-client-rekognition";
import { emulator } from "../../../test/emulator.js";

const send = emulator(rekognition);

test("Rekognition ListCollections returns a list", () =>
  pipe(ListCollections, send, get("CollectionIds"), Array.isArray, assert.ok));
