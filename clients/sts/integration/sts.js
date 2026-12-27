import assert from "node:assert/strict";
import test from "node:test";
import { pipe, tap } from "riocuru";
import { sts, GetCallerIdentity } from "@grucloud/aws-client-sts";
import { emulator } from "../../../test/emulator.js";

const send = emulator(sts);

test("STS returns the emulator caller identity", () =>
  pipe(
    GetCallerIdentity,
    send,
    tap(({ Account }) => assert.match(Account, /^\d{12}$/)),
    ({ Arn }) => assert.match(Arn, /^arn:aws:/),
  ));
