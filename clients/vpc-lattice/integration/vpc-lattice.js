import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import {
  vpcLattice,
  ListDomainVerifications,
} from "@grucloud/aws-client-vpc-lattice";
import { emulator } from "../../../test/emulator.js";

const send = emulator(vpcLattice);

test("VPC Lattice ListDomainVerifications returns a list", () =>
  pipe(ListDomainVerifications, send, get("items"), Array.isArray, assert.ok));
