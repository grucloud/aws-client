import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { appsync, ListGraphqlApis } from "@grucloud/aws-client-appsync";
import { emulator } from "../../../test/emulator.js";

const send = emulator(appsync);

test("AppSync ListGraphqlApis returns a list", () =>
  pipe(ListGraphqlApis, send, get("graphqlApis"), Array.isArray, assert.ok));
