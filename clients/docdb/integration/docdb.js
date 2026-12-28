import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { docdb, DescribeCertificates } from "@grucloud/aws-client-docdb";
import { emulator } from "../../../test/emulator.js";

const send = emulator(docdb);

test("DocDB DescribeCertificates returns a list", () =>
  pipe(
    DescribeCertificates,
    send,
    get("Certificates"),
    Array.isArray,
    assert.ok,
  ));
