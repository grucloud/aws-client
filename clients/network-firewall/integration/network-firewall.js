import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import {
  networkFirewall,
  ListFirewalls,
} from "@grucloud/aws-client-network-firewall";
import { emulator } from "../../../test/emulator.js";

const send = emulator(networkFirewall);

test("NetworkFirewall ListFirewalls returns a list", () =>
  pipe(ListFirewalls, send, get("Firewalls"), Array.isArray, assert.ok));
