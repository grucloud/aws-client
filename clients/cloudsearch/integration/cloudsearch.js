import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { cloudsearch, DescribeDomains } from "@grucloud/aws-client-cloudsearch";
import { emulator } from "../../../test/emulator.js";

const send = emulator(cloudsearch);

test("CloudSearch DescribeDomains returns a list", () =>
  pipe(
    DescribeDomains,
    send,
    get("DomainStatusList"),
    Array.isArray,
    assert.ok,
  ));
