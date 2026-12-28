import assert from "node:assert/strict";
import test from "node:test";
import { eq, get, pipe, tap } from "riocuru";
import {
  CreateOrganization,
  DeleteOrganization,
  DescribeAccount,
  DescribeOrganization,
  organizations,
} from "@grucloud/aws-client-organizations";
import { emulator } from "../../../test/emulator.js";

const send = emulator(organizations);

test("Organizations creates and reads an organization", (testContext) =>
  pipe(
    CreateOrganization,
    (action) => send(action, { FeatureSet: "ALL" }),
    tap(() => testContext.after(() => send(DeleteOrganization))),
    () => send(DescribeOrganization),
    eq(get("Organization.FeatureSet"), "ALL"),
    assert.ok,
  ));

test("Organizations gives the name of an error", () =>
  assert.rejects(send(DescribeAccount, { AccountId: "000000000001" }), {
    name: "AWSOrganizationsNotInUseException",
  }));
