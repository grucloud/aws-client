import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { eq, get, pipe, tap } from "riocuru";
import {
  cloudfront,
  CreateOriginAccessControl,
  DeleteOriginAccessControl,
  GetDistribution,
  GetOriginAccessControl,
} from "@grucloud/aws-client-cloudfront";
import { emulator } from "../../../test/emulator.js";

const send = emulator(cloudfront);

const Name = "client-" + randomUUID();

const OriginAccessControlConfig = {
  Name,
  SigningProtocol: "sigv4",
  SigningBehavior: "always",
  OriginAccessControlOriginType: "s3",
};

test("CloudFront creates and reads an origin access control", (testContext) =>
  pipe(
    CreateOriginAccessControl,
    (action) => send(action, { OriginAccessControlConfig }),
    tap(({ ETag, OriginAccessControl: { Id } }) =>
      testContext.after(() =>
        send(DeleteOriginAccessControl, { Id, IfMatch: ETag }),
      ),
    ),
    ({ OriginAccessControl: { Id } }) => send(GetOriginAccessControl, { Id }),
    eq(get("OriginAccessControl.OriginAccessControlConfig.Name"), Name),
    assert.ok,
  ));

test("CloudFront gives the name of an error", () =>
  assert.rejects(send(GetDistribution, { Id: "missing" }), {
    name: "NoSuchDistribution",
  }));
