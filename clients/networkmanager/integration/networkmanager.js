import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import {
  networkmanager,
  ListAttachmentNatConfigurations,
} from "@grucloud/aws-client-networkmanager";
import { emulator } from "../../../test/emulator.js";

const send = emulator(networkmanager);

test("NetworkManager ListAttachmentNatConfigurations returns a list", () =>
  pipe(
    ListAttachmentNatConfigurations,
    send,
    get("AttachmentNatConfigurations"),
    Array.isArray,
    assert.ok,
  ));
