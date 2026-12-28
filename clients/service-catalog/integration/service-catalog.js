import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import {
  serviceCatalog,
  ListPortfolios,
} from "@grucloud/aws-client-service-catalog";
import { emulator } from "../../../test/emulator.js";

const send = emulator(serviceCatalog);

test("ServiceCatalog ListPortfolios returns a list", () =>
  pipe(
    ListPortfolios,
    send,
    get("PortfolioDetails"),
    Array.isArray,
    assert.ok,
  ));
