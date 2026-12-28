import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import {
  servicediscovery,
  ListNamespaces,
} from "@grucloud/aws-client-servicediscovery";
import { emulator } from "../../../test/emulator.js";

const send = emulator(servicediscovery);

test("ServiceDiscovery ListNamespaces returns a list", () =>
  pipe(ListNamespaces, send, get("Namespaces"), Array.isArray, assert.ok));
