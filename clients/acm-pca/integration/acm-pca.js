import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import {
  acmPca,
  ListCertificateAuthorities,
} from "@grucloud/aws-client-acm-pca";
import { emulator } from "../../../test/emulator.js";

const send = emulator(acmPca);

test("ACMPCA ListCertificateAuthorities returns a list", () =>
  pipe(
    ListCertificateAuthorities,
    send,
    get("CertificateAuthorities"),
    Array.isArray,
    assert.ok,
  ));
