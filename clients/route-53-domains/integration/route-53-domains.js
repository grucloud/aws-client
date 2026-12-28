import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import {
  route53Domains,
  ListDomains,
} from "@grucloud/aws-client-route-53-domains";
import { emulator } from "../../../test/emulator.js";

const send = emulator(route53Domains);

test("Route53Domains ListDomains returns a list", () =>
  pipe(ListDomains, send, get("Domains"), Array.isArray, assert.ok));
