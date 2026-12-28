import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import {
  costExplorer,
  ListCommitmentPurchaseAnalyses,
} from "@grucloud/aws-client-cost-explorer";
import { emulator } from "../../../test/emulator.js";

const send = emulator(costExplorer);

test("Cost Explorer ListCommitmentPurchaseAnalyses returns a list", () =>
  pipe(
    ListCommitmentPurchaseAnalyses,
    send,
    get("AnalysisSummaryList"),
    Array.isArray,
    assert.ok,
  ));
