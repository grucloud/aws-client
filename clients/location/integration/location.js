import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import {
  location,
  ListGeofenceCollections,
} from "@grucloud/aws-client-location";
import { emulator } from "../../../test/emulator.js";

const send = emulator(location);

test("Location ListGeofenceCollections returns a list", () =>
  pipe(
    ListGeofenceCollections,
    send,
    get("Entries"),
    Array.isArray,
    assert.ok,
  ));
