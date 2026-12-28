import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import {
  opensearchserverless,
  ListCollections,
} from "@grucloud/aws-client-opensearchserverless";
import { emulator } from "../../../test/emulator.js";

const send = emulator(opensearchserverless);

test("OpenSearchServerless ListCollections returns a list", () =>
  pipe(
    ListCollections,
    send,
    get("collectionSummaries"),
    Array.isArray,
    assert.ok,
  ));
