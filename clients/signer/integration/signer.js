import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { signer, ListSigningJobs } from "@grucloud/aws-client-signer";
import { emulator } from "../../../test/emulator.js";

const send = emulator(signer);

test("signer ListSigningJobs returns a list", () =>
  pipe(ListSigningJobs, send, get("jobs"), Array.isArray, assert.ok));
