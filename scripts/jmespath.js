import {
  all,
  and,
  append,
  assign,
  callProp,
  eq,
  find,
  get,
  identity,
  isIn,
  keys,
  pipe,
  pluck,
  prepend,
  switchCase,
  tap,
  unless,
  when,
} from "riocuru";

// The JMESPath expressions of the waiters => the source of a JavaScript function:
// "Reservations[].Instances[].State.Name"
// => (x) => x.Reservations.flat().map((x1) => x1.Instances).flat().map((x2) => x2.State.Name)
// As in the AWS SDK, a missing field throws, and the expression does not match.
// Only the syntax that the models use is accepted.

// A recursive descent parser. Each step takes a state and returns the next one:
// - text: the expression, for the errors
// - tokens: the ones which are not read yet
// - token: the last one read
// - scope: the variable which has the fields, x or the item of a list
// - count: how many items have a name, x1, x2…
// - source: the JavaScript of what is read

const fail = (toMessage) => (state) => {
  throw new Error(`${toMessage(state)}: ${state.text}`);
};

// The second group is a character which starts no token.
const TOKENS =
  /\s*(?:(\|\||&&|[=!<>]=|[<>!()]|\[\?|\[\]|\[|,|\]|\.|'[^']*'|`[^`]*`|[A-Za-z_]\w*)|(\S))/g;

const tokenize = pipe(
  all({
    text: identity,
    matches: (text) => [...text.matchAll(TOKENS)],
  }),
  assign({ unsupported: pipe(get("matches"), find(get(2))) }),
  tap.if(
    get("unsupported"),
    fail(({ unsupported }) => `Unsupported JMESPath at ${unsupported.index}`),
  ),
  get("matches"),
  pluck(1),
);

const nextToken = get("tokens.0");

const isNext = (token) => eq(nextToken, token);

const isToken = (token) => eq(get("token"), token);

const read = assign({
  token: nextToken,
  tokens: pipe(get("tokens"), callProp("slice", 1)),
});

const readAny = pipe(
  unless(
    nextToken,
    fail(() => "Expected more, got undefined"),
  ),
  read,
);

const readOnly = (token) =>
  pipe(
    unless(
      isNext(token),
      fail((state) => `Expected ${token}, got ${nextToken(state)}`),
    ),
    read,
  );

const write = (toText) => assign({ source: toText });

const writeAround = (change) => write(pipe(get("source"), change));

// Reads with a parser, and puts its source in a field: the rest of the state stays.
const readInto =
  ({ field, parser }) =>
  (state) =>
    pipe(state, parser, ({ tokens, count, source }) => ({
      ...state,
      tokens,
      count,
      [field]: source,
    }));

const nameItem = pipe(
  assign({ count: ({ count }) => count + 1 }),
  assign({ item: pipe(get("count"), prepend("x")) }),
);

// .State
const readField = pipe(
  readOnly("."),
  readAny,
  write(({ source, token }) => `${source}.${token}`),
);

// .State.Name
const readFields = pipe(
  readField,
  when(isNext("."), (state) => readFields(state)),
);

// The rest of a path, after a list, applies to each of its items.
// A single expression in a multiselect list, as in Groups[].[length(Instances) >= MinSize][].
const projectList = pipe(
  readOnly("["),
  assign({ scope: get("item") }),
  (state) => readOr(state),
  readOnly("]"),
  writeAround((source) => `[${source}]`),
);

const project = switchCase(
  isNext("."),
  pipe(
    nameItem,
    readInto({
      field: "path",
      parser: switchCase(
        eq(get("tokens.1"), "["),
        pipe(readOnly("."), projectList),
        pipe(write(get("item")), readFields),
      ),
    }),
    write(({ source, item, path }) => `${source}.map((${item}) => ${path})`),
    (state) => readSteps(state),
  ),
  isNext("[]"),
  (state) => readSteps(state),
  identity,
);

const readSteps = switchCase(
  isNext("[]"),
  pipe(read, writeAround(append(".flat()")), project),
  isNext("[?"),
  pipe(
    read,
    nameItem,
    readInto({
      field: "condition",
      parser: pipe(assign({ scope: get("item") }), (state) => readOr(state)),
    }),
    readOnly("]"),
    write(
      ({ source, item, condition }) =>
        `${source}.filter((${item}) => ${condition})`,
    ),
    project,
  ),
  isNext("."),
  pipe(readField, (state) => readSteps(state)),
  identity,
);

// (a || b), after its first parenthesis
const readGroup = pipe((state) => readOr(state), readOnly(")"));

const isQuotedBy = (quote) => eq(get("token.0"), quote);

const isName = pipe(get("token"), callProp("match", /^[A-Za-z_]/));

const unquote = callProp("slice", 1, -1);

const readOperand = pipe(
  readAny,
  switchCase(
    isToken("!"),
    pipe((state) => readOperand(state), writeAround(prepend("!"))),
    isToken("("),
    pipe(
      readGroup,
      writeAround((source) => `(${source})`),
    ),
    and(isToken("contains"), isNext("(")),
    pipe(
      read,
      readInto({ field: "collection", parser: (state) => readOr(state) }),
      readOnly(","),
      readGroup,
      write(({ collection, source }) => `${collection}.includes(${source})`),
    ),
    and(isToken("length"), isNext("(")),
    pipe(read, readGroup, writeAround(append(".length"))),
    isQuotedBy("'"),
    write(pipe(get("token"), unquote, JSON.stringify)),
    isQuotedBy("`"),
    write(pipe(get("token"), unquote, JSON.parse, JSON.stringify)),
    isName,
    pipe(
      write(({ scope, token }) => `${scope}.${token}`),
      readSteps,
    ),
    fail(({ token }) => `Unexpected ${token}`),
  ),
);

const COMPARATORS = {
  "==": "===",
  "!=": "!==",
  "<=": "<=",
  ">=": ">=",
  "<": "<",
  ">": ">",
};

const readComparison = pipe(
  readOperand,
  when(
    pipe(nextToken, isIn(keys(COMPARATORS))),
    pipe(
      read,
      assign({ comparator: ({ token }) => COMPARATORS[token] }),
      readInto({ field: "right", parser: readOperand }),
      write(
        ({ source, comparator, right }) => `${source} ${comparator} ${right}`,
      ),
    ),
  ),
);

const readAnd = pipe(
  readComparison,
  when(
    isNext("&&"),
    pipe(
      read,
      readInto({ field: "right", parser: (state) => readAnd(state) }),
      write(({ source, right }) => `${source} && ${right}`),
    ),
  ),
);

const readOr = pipe(
  readAnd,
  when(
    isNext("||"),
    pipe(
      read,
      readInto({ field: "right", parser: (state) => readOr(state) }),
      write(({ source, right }) => `(${source} || ${right})`),
    ),
  ),
);

export const toSource = pipe(
  all({ text: identity, tokens: tokenize, scope: () => "x", count: () => 0 }),
  readOr,
  tap.if(
    nextToken,
    fail((state) => `Unexpected ${nextToken(state)}`),
  ),
  get("source"),
  prepend("(x) => "),
);
