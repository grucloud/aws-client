import test from "node:test";
import { get, pipe, set, objOf } from "riocuru";
import { CheckCapacity, GetRuleGroup, wafv2 } from "@grucloud/aws-client-wafv2";
import { config, expect } from "../../../test/mock.js";

const Statement = {
  AndStatement: {
    Statements: [
      { GeoMatchStatement: { CountryCodes: ["US"] } },
      {
        NotStatement: {
          Statement: {
            ByteMatchStatement: {
              FieldToMatch: { UriPath: {} },
              PositionalConstraint: "STARTS_WITH",
              SearchString: Uint8Array.of(47, 97),
              TextTransformations: [{ Priority: 0, Type: "NONE" }],
            },
          },
        },
      },
    ],
  },
};

const Rules = [{ Statement }];

const searchPath =
  "Rules.0.Statement.AndStatement.Statements.1.NotStatement.Statement.ByteMatchStatement.SearchString";

const check = wafv2({
  ...config,
  fetch: (...[, { body }]) =>
    pipe(
      body,
      JSON.parse,
      get(searchPath),
      expect("L2E="),
      () => new Response('{"Capacity":10}'),
    ),
});

test("WAF encodes bytes inside nested AND and NOT statements", () =>
  pipe(
    CheckCapacity,
    (action) => check(action, { Scope: "REGIONAL", Rules }),
    get("Capacity"),
    expect(10),
  ));

const read = wafv2({
  ...config,
  fetch: () =>
    pipe(
      { Rules },
      set(searchPath, "L2E="),
      objOf("RuleGroup"),
      JSON.stringify,
      (body) => new Response(body),
    ),
});

test("WAF decodes bytes inside nested AND and NOT statements", () =>
  pipe(
    GetRuleGroup,
    (action) =>
      read(action, { Scope: "REGIONAL", Name: "example", Id: "group" }),
    get("RuleGroup.Rules"),
    expect(Rules),
  ));
