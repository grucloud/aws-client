import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { macie2, ListFindings } from "@grucloud/aws-client-macie2";
import { emulator } from "../../../test/emulator.js";

const send = emulator(macie2);

test("Macie2 ListFindings returns a list", () =>
  pipe(ListFindings, send, get("findingIds"), Array.isArray, assert.ok));
