import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { opensearch, ListDomainNames } from "@grucloud/aws-client-opensearch";
import { emulator } from "../../../test/emulator.js";

const send = emulator(opensearch);

test("OpenSearch ListDomainNames returns a list", () =>
  pipe(ListDomainNames, send, get("DomainNames"), Array.isArray, assert.ok));
