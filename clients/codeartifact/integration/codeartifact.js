import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { codeartifact, ListDomains } from "@grucloud/aws-client-codeartifact";
import { emulator } from "../../../test/emulator.js";

const send = emulator(codeartifact);

test("Codeartifact ListDomains returns a list", () =>
  pipe(ListDomains, send, get("domains"), Array.isArray, assert.ok));
