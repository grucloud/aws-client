import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { callProp, forEach, map, pipe } from "riocuru";
import { parseXml } from "../parseXml.js";

const element = ({
  tag = "a",
  name = tag,
  attributes = {},
  text = "",
  children = [],
}) => ({ tag, name, attributes, text, children });

const DOCUMENTS = [
  { title: "an empty element", xml: "<a></a>" },
  { title: "an element without an end", xml: "<a />" },
  { title: "a space in the end", xml: "<a></a >" },
  {
    title: "a declaration, a DTD, comments and instructions",
    xml: `<?xml version="1.0"?>\n<!DOCTYPE a SYSTEM ">" '>' [<!ELEMENT a ANY>]>\n<!-- <b> --><a><?b <c> ?><!-- </a> --></a>\n`,
  },
  {
    title: "the children, with the text around them",
    xml: "<a>1<b>2</b>3<b/></a>",
    text: "13",
    children: [element({ tag: "b", text: "2" }), element({ tag: "b" })],
  },
  {
    title: "a prefix",
    xml: "<s:a></s:a>",
    tag: "s:a",
    name: "a",
  },
  {
    title: "attributes",
    xml: `<a xsi:type="User"\n b = '"&lt;>' c=""/>`,
    attributes: { "xsi:type": "User", b: '"<>', c: "" },
  },
  {
    title: "references",
    xml: "<a>&lt;&gt;&amp;&quot;&apos;&#65;&#x1F600;&#xe9;</a>",
    text: "<>&\"'A😀é",
  },
  {
    title: "a reference is decoded once",
    xml: "<a>&amp;lt;</a>",
    text: "&lt;",
  },
  {
    title: "unknown references, as the AWS SDK",
    xml: "<a>1&nbsp;2&constructor;3 & 4</a>",
    text: "123 & 4",
  },
  {
    title: "the control characters in a key of S3",
    xml: "<a>&#x1;\u0002</a>",
    text: "\u0001\u0002",
  },
  {
    title: "CDATA, which has no reference",
    xml: "<a>1<![CDATA[<b>&amp;]]><![CDATA[]]>2</a>",
    text: "1<b>&amp;2",
  },
  {
    title: "the ends of line, but not a reference to a return",
    xml: "<a>1\r\n2\r3&#13;\n</a>",
    text: "1\n2\n3\r\n",
  },
];

describe("parseXml reads", () =>
  pipe(
    DOCUMENTS,
    forEach(({ title, xml, ...expected }) =>
      test(title, () => assert.deepEqual(parseXml(xml), element(expected))),
    ),
  ));

const INVALID = [
  ["", /^expected one root element$/],
  ["  ", /^expected one root element$/],
  ["text", /^expected one root element$/],
  ["<a/>text", /^expected one root element$/],
  ["<a/><b/>", /^expected one root element$/],
  ["<a>", /^<a> is not closed$/],
  ["<a><b></b>", /^<a> is not closed$/],
  ["<a><b></a></b>", /^unexpected <\/a>$/],
  ["<s:a></a>", /^unexpected <\/a>$/],
  ["<a/></a>", /^unexpected <\/a>$/],
  ["<a", /^unexpected <a$/],
  ["<a b></a>", /^unexpected <a b><\/a>$/],
  ["<a b=c></a>", /^unexpected <a b=c><\/a>$/],
  ['<a b="<"></a>', /^unexpected <a b="<"><\/a>$/],
  ["<a>1 < 2</a>", /^unexpected < 2<\/a>$/],
  ["<a><!-- </a>", /^unexpected <!-- <\/a>$/],
  ["<a><![CDATA[</a>", /^unexpected <!\[CDATA\[<\/a>$/],
  ["<a>&#x110000;</a>", /^Invalid code point 1114112$/],
];

describe("parseXml rejects", () =>
  pipe(
    INVALID,
    forEach(([xml, message]) =>
      test(JSON.stringify(xml), () =>
        assert.throws(() => parseXml(xml), { message }),
      ),
    ),
  ));

const SIZE = 1_000_000;

// The time does not grow with the square of the size.
const LARGE = ["<!--", "<![CDATA[", "<", "<a ", "&", "<!DOCTYPE["];

test("a large invalid document fails quickly", { timeout: 20_000 }, () =>
  pipe(
    LARGE,
    map(callProp("repeat", SIZE)),
    forEach((xml) => assert.throws(() => parseXml(xml))),
  ),
);

test("deep elements do not overflow the stack", () =>
  assert.equal(
    parseXml("<a>".repeat(100_000) + "</a>".repeat(100_000)).children.length,
    1,
  ));
