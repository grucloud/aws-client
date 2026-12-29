import plugin from "eslint-plugin-riocuru";

// The JMESPath expressions of the waiters, which are generated
const EXPRESSIONS = [
  "no-inline-negation",
  "no-logical-operators",
  "no-method-chain",
  "no-strict-equality",
  "prefer-get",
  "prefer-is-empty",
];

export default [
  ...plugin.configs.recommended,
  {
    files: ["clients/*/v3.js"],
    rules: Object.fromEntries(
      EXPRESSIONS.map((name) => ["riocuru/" + name, "off"]),
    ),
  },
  {
    files: ["clients/*/all.js"],
    rules: { "riocuru/prefer-keys-values": "off" },
  },
];
