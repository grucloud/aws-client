import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import {
  accessanalyzer,
  ListAnalyzers,
} from "@grucloud/aws-client-accessanalyzer";
import { emulator } from "../../../test/emulator.js";

const send = emulator(accessanalyzer);

test("Access Analyzer ListAnalyzers returns a list", () =>
  pipe(ListAnalyzers, send, get("analyzers"), Array.isArray, assert.ok));
