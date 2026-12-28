import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { eq, get, pipe, tap } from "riocuru";
import {
  acm,
  DeleteCertificate,
  DescribeCertificate,
  RequestCertificate,
} from "@grucloud/aws-client-acm";
import { emulator } from "../../../test/emulator.js";

const send = emulator(acm);

const DomainName = randomUUID() + ".example.com";

test("ACM requests and reads a certificate", (testContext) =>
  pipe(
    RequestCertificate,
    (action) => send(action, { DomainName, ValidationMethod: "DNS" }),
    get("CertificateArn"),
    tap((CertificateArn) =>
      testContext.after(() => send(DeleteCertificate, { CertificateArn })),
    ),
    (CertificateArn) => send(DescribeCertificate, { CertificateArn }),
    eq(get("Certificate.DomainName"), DomainName),
    assert.ok,
  ));

test("ACM gives the name of an error", () =>
  assert.rejects(
    send(DescribeCertificate, {
      CertificateArn:
        "arn:aws:acm:us-east-1:123456789012:certificate/00000000-0000-0000-0000-000000000000",
    }),
    { name: "ResourceNotFoundException" },
  ));
