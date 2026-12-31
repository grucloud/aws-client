import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { eq, get, pipe, tap } from "riocuru";
import {
  CreateSecret,
  DeleteSecret,
  GetSecretValue,
  secretsManager,
} from "@grucloud/aws-client-secrets-manager";
import { emulator } from "../../../test/emulator.js";

const send = emulator(secretsManager);

const Name = `client/${randomUUID()}`;

const SecretString = JSON.stringify({ password: "not a real one" });

test("Secrets Manager creates and reads a secret", (testContext) =>
  pipe(
    CreateSecret,
    tap(() =>
      testContext.after(() =>
        send(DeleteSecret, {
          SecretId: Name,
          ForceDeleteWithoutRecovery: true,
        }),
      ),
    ),
    (action) =>
      send(action, { Name, SecretString, ClientRequestToken: randomUUID() }),
    () => send(GetSecretValue, { SecretId: Name }),
    eq(get("SecretString"), SecretString),
    assert.ok,
  ));

test("Secrets Manager gives the name of an error", () =>
  assert.rejects(send(GetSecretValue, { SecretId: "missing" }), {
    name: "ResourceNotFoundException",
  }));
