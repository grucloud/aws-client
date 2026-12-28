import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import {
  licenseManager,
  ListDistributedGrants,
} from "@grucloud/aws-client-license-manager";
import { emulator } from "../../../test/emulator.js";

const send = emulator(licenseManager);

test("LicenseManager ListDistributedGrants returns a list", () =>
  pipe(ListDistributedGrants, send, get("Grants"), Array.isArray, assert.ok));
