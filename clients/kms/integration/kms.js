import assert from "node:assert/strict";
import test from "node:test";
import { eq, get, pipe, tap } from "riocuru";
import {
  CreateKey,
  Decrypt,
  DescribeKey,
  Encrypt,
  kms,
  ScheduleKeyDeletion,
} from "@grucloud/aws-client-kms";
import { emulator } from "../../../test/emulator.js";

const send = emulator(kms);

const toText = (bytes) => new TextDecoder().decode(bytes);

test("KMS encrypts and decrypts with a new key", (testContext) =>
  pipe(
    CreateKey,
    send,
    get("KeyMetadata.KeyId"),
    tap((KeyId) =>
      testContext.after(() =>
        send(ScheduleKeyDeletion, { KeyId, PendingWindowInDays: 7 }),
      ),
    ),
    (KeyId) => send(Encrypt, { KeyId, Plaintext: "clear text" }),
    ({ CiphertextBlob }) => send(Decrypt, { CiphertextBlob }),
    eq(pipe(get("Plaintext"), toText), "clear text"),
    assert.ok,
  ));

test("KMS gives the name of an error", () =>
  assert.rejects(
    send(DescribeKey, { KeyId: "00000000-0000-0000-0000-000000000000" }),
    { name: "NotFoundException" },
  ));
