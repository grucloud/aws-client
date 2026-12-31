import {
  all,
  and,
  callProp,
  eq,
  first,
  get,
  isEmpty,
  last,
  map,
  not,
  pipe,
  reduce,
  replace,
  size,
  slice,
  startsWith,
  switchCase,
  tap,
  trim,
  when,
} from "riocuru";

// A small XML parser for the answers of AWS. As the one of the AWS SDK, it skips the DTD, and
// accepts the control characters that XML 1.0 forbids: S3 allows them in the keys of objects.

const NAME = `[^\\s=<>"'/]+`;
const VALUE = `"[^"<]*"|'[^'<]*'`;
const ATTRIBUTE = new RegExp(`(${NAME})\\s*=\\s*(${VALUE})`, "g");

// Every character is in a token: what the others do not accept is invalid, up to the end.
const TOKENS = [
  "(?<text>[^<]+)",
  `</(?<closed>${NAME})\\s*>`,
  `<(?<opened>(?![!?])${NAME})(?<attributes>(?:\\s+${NAME}\\s*=\\s*(?:${VALUE}))*)\\s*(?<empty>/?)>`,
  "<!\\[CDATA\\[(?<cdata>[^]*?)\\]\\]>",
  "<!--[^]*?-->",
  "<\\?[^]*?\\?>",
  `<!DOCTYPE(?:[^<>["']|"[^"]*"|'[^']*'|\\[[^\\]]*\\])*>`,
  "(?<invalid><[^]*)",
];

const TOKEN = new RegExp(TOKENS.join("|"), "gi");

const NAMED = {
  __proto__: null,
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
};

// "&amp;" => "&", "&#x41;" => "A". As in the AWS SDK, an unknown name gives nothing.
const decodeReference = pipe(
  slice(1, -1),
  switchCase(
    startsWith("#"),
    pipe(slice(1), replace(/^x/i, "0x"), Number, String.fromCodePoint),
    (name) => pipe(NAMED, get([name], "")),
  ),
);

const decodeReferences = replace(
  /&(?:#x[\da-f]+|#\d+|[a-z][\da-z]*);/gi,
  (reference) => decodeReference(reference),
);

// ' xsi:type="Group"' => { "xsi:type": "Group" }
const toAttributes = switchCase(
  isEmpty,
  () => ({}),
  pipe(
    callProp("matchAll", ATTRIBUTE),
    Array.from,
    map(([, name, value]) => [name, decodeReferences(value.slice(1, -1))]),
    Object.fromEntries,
  ),
);

// "s3:Bucket" is the tag, which its end repeats, and "Bucket" the name.
const toElement = ({ opened, attributes }) => ({
  tag: opened,
  name: opened.slice(opened.indexOf(":") + 1),
  attributes: toAttributes(attributes),
  text: "",
  children: [],
});

const fail = (message) => {
  throw new Error(message);
};

const append = (toText) => (context) =>
  (last(context.stack).text += toText(context));

const close = pipe(
  get("stack"),
  all({ child: callProp("pop"), parent: last }),
  ({ parent, child }) => parent.children.push(child),
);

const open = pipe(
  tap(({ stack, groups }) => stack.push(toElement(groups))),
  when(get("groups.empty"), close),
);

const isOpen = eq(({ stack }) => last(stack).tag, get("groups.closed"));

const visit = switchCase(
  get("groups.text"),
  append(pipe(get("groups.text"), decodeReferences)),
  get("groups.opened"),
  open,
  and(get("groups.closed"), isOpen),
  close,
  get("groups.closed"),
  pipe(({ groups }) => `unexpected </${groups.closed}>`, fail),
  get("groups.cdata"),
  append(get("groups.cdata")),
  get("groups.invalid"),
  pipe(({ groups }) => `unexpected ${groups.invalid.slice(0, 20)}`, fail),
  undefined,
);

const advance = pipe(tap(visit), get("stack"));

const isDocument = and(
  pipe(get("children"), eq(size, 1)),
  pipe(get("text"), trim, isEmpty),
);

// "<a b='c'>d</a>" => { name: "a", attributes: { b: "c" }, text: "d", children: [] }
export const parseXml = pipe(
  replace(/\r\n?/g, "\n"),
  callProp("matchAll", TOKEN),
  // The elements which are open: the last one receives the text and the children.
  reduce(
    (stack, { groups }) => advance({ stack, groups }),
    () => [{ text: "", children: [] }],
  ),
  tap.if(
    not(eq(size, 1)),
    pipe(last, ({ tag }) => `<${tag}> is not closed`, fail),
  ),
  first,
  tap.if(not(isDocument), () => fail("expected one root element")),
  get("children.0"),
);
