import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import {
  serviceQuotas,
  ListServices,
} from "@grucloud/aws-client-service-quotas";
import { emulator } from "../../../test/emulator.js";

const send = emulator(serviceQuotas);

test("ServiceQuotas ListServices returns a list", () =>
  pipe(ListServices, send, get("Services"), Array.isArray, assert.ok));
