import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { budgets, DescribeBudgets } from "@grucloud/aws-client-budgets";
import { emulator } from "../../../test/emulator.js";

const send = emulator(budgets);

test("Budgets DescribeBudgets returns a list", () =>
  pipe(
    () => send(DescribeBudgets, { AccountId: "123456789012" }),
    get("Budgets"),
    Array.isArray,
    assert.ok,
  ));
