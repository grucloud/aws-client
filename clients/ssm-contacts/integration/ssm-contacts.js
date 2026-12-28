import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { ssmContacts, ListContacts } from "@grucloud/aws-client-ssm-contacts";
import { emulator } from "../../../test/emulator.js";

const send = emulator(ssmContacts);

test("SSMContacts ListContacts returns a list", () =>
  pipe(ListContacts, send, get("Contacts"), Array.isArray, assert.ok));
