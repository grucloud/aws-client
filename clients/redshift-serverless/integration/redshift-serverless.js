import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import {
  redshiftServerless,
  ListNamespaces,
} from "@grucloud/aws-client-redshift-serverless";
import { emulator } from "../../../test/emulator.js";

const send = emulator(redshiftServerless);

test("RedshiftServerless ListNamespaces returns a list", () =>
  pipe(ListNamespaces, send, get("namespaces"), Array.isArray, assert.ok));
