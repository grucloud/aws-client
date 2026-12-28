import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { sagemaker, ListAIBenchmarkJobs } from "@grucloud/aws-client-sagemaker";
import { emulator } from "../../../test/emulator.js";

const send = emulator(sagemaker);

test("SageMaker ListAIBenchmarkJobs returns a list", () =>
  pipe(
    ListAIBenchmarkJobs,
    send,
    get("AIBenchmarkJobs"),
    Array.isArray,
    assert.ok,
  ));
