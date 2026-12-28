import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import {
  route53resolver,
  ListResolverEndpoints,
} from "@grucloud/aws-client-route53resolver";
import { emulator } from "../../../test/emulator.js";

const send = emulator(route53resolver);

test("Route53Resolver ListResolverEndpoints returns a list", () =>
  pipe(
    ListResolverEndpoints,
    send,
    get("ResolverEndpoints"),
    Array.isArray,
    assert.ok,
  ));
