/* eslint-disable riocuru/no-imperative-control-flow, riocuru/no-mutable-binding, riocuru/no-strict-equality, riocuru/no-ternary, riocuru/no-block-arrow, riocuru/no-logical-operators, riocuru/no-multiple-params, riocuru/prefer-is-empty -- A recursive descent parser, which reads one token at a time. */

// The JMESPath expressions of the waiters => the source of a JavaScript function:
// "Reservations[].Instances[].State.Name"
// => (x) => x.Reservations.flat().map((x1) => x1.Instances).flat().map((x2) => x2.State.Name)
// As in the AWS SDK, a missing field throws, and the expression does not match.
// Only the syntax that the models use is accepted.

const TOKENS =
  /\s*(\|\||&&|[=!<>]=|[<>!()]|\[\?|\[\]|\]|\.|'[^']*'|`[^`]*`|[A-Za-z_]\w*)/y;

const tokenize = (text) => {
  const tokens = [];
  TOKENS.lastIndex = 0;
  while (TOKENS.lastIndex < text.trimEnd().length) {
    const { lastIndex } = TOKENS;
    const match = TOKENS.exec(text);
    if (!match) {
      throw new Error(`Unsupported JMESPath at ${lastIndex}: ${text}`);
    }
    tokens.push(match[1]);
  }
  return tokens;
};

const COMPARATORS = { "==": "===", "!=": "!==" };

const isName = (token) => /^[A-Za-z_]/.test(token);

export const toSource = (text) => {
  const tokens = tokenize(text);
  let count = 0;

  const take = (expected) => {
    const token = tokens.shift();
    if (token === undefined || (expected && token !== expected)) {
      throw new Error(`Expected ${expected ?? "more"}, got ${token}: ${text}`);
    }
    return token;
  };

  const optional = (token) => tokens[0] === token && take();

  // The rest of a path, after a list, applies to each of its items.
  const project = (list) => {
    if (tokens[0] !== ".") {
      return tokens[0] === "[]" ? steps(list) : list;
    }
    const item = `x${++count}`;
    take(".");
    let path = `${item}.${take()}`;
    while (optional(".")) {
      path += `.${take()}`;
    }
    return steps(`${list}.map((${item}) => ${path})`);
  };

  const steps = (path) => {
    if (optional("[]")) {
      return project(`${path}.flat()`);
    }
    if (optional("[?")) {
      const item = `x${++count}`;
      const condition = either(item);
      take("]");
      return project(`${path}.filter((${item}) => ${condition})`);
    }
    return optional(".") ? steps(`${path}.${take()}`) : path;
  };

  const operand = (scope) => {
    const token = take();
    if (token === "!") {
      return `!${operand(scope)}`;
    }
    if (token === "(") {
      const inner = either(scope);
      take(")");
      return `(${inner})`;
    }
    if (token === "length" && optional("(")) {
      const list = either(scope);
      take(")");
      return `${list}.length`;
    }
    if (/^['`]/.test(token)) {
      const value = token.slice(1, -1);
      return JSON.stringify(token[0] === "`" ? JSON.parse(value) : value);
    }
    if (!isName(token)) {
      throw new Error(`Unexpected ${token}: ${text}`);
    }
    return steps(`${scope}.${token}`);
  };

  const comparison = (scope) => {
    const left = operand(scope);
    return /^([=!<>]=|[<>])$/.test(tokens[0])
      ? pair(left, take(), operand(scope))
      : left;
  };

  const pair = (left, comparator, right) =>
    `${left} ${COMPARATORS[comparator] ?? comparator} ${right}`;

  const both = (scope) => {
    const left = comparison(scope);
    return optional("&&") ? `${left} && ${both(scope)}` : left;
  };

  const either = (scope) => {
    const left = both(scope);
    return optional("||") ? `(${left} || ${either(scope)})` : left;
  };

  const source = either("x");
  if (tokens.length > 0) {
    throw new Error(`Unexpected ${tokens[0]}: ${text}`);
  }
  return `(x) => ${source}`;
};
