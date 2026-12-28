import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import {
  elasticBeanstalk,
  ListAvailableSolutionStacks,
} from "@grucloud/aws-client-elastic-beanstalk";
import { emulator } from "../../../test/emulator.js";

const send = emulator(elasticBeanstalk);

test("Elastic Beanstalk ListAvailableSolutionStacks returns a list", () =>
  pipe(
    ListAvailableSolutionStacks,
    send,
    get("SolutionStacks"),
    Array.isArray,
    assert.ok,
  ));
