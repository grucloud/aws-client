/* eslint-disable riocuru/no-class, riocuru/no-multiple-params -- The public constructors and middleware signatures of SDK v3. */
import {
  and,
  eq,
  filter,
  gt,
  lt,
  reduceRight,
  all,
  assign,
  objOf,
  pick,
  get,
  isEmpty,
  not,
  pipe,
  switchCase,
  tap,
  unless,
  isNotEmpty,
} from "riocuru";

const order = {
  initialize: 0,
  serialize: 1,
  build: 2,
  finalizeRequest: 3,
  deserialize: 4,
};
const rank = { high: 0, normal: 1, low: 2 };

const invalid = (message) => {
  throw new Error(message);
};

const position = ({ step, priority }) => order[step] * 3 + rank[priority];

export const createStack = () => ({
  entries: [],
  add(
    middleware,
    { name, step = "initialize", priority = "normal", override = false } = {},
  ) {
    const entry = { middleware, name, step, priority };
    const index = this.entries.findIndex(
      and(() => Boolean(name), eq(get("name"), name)),
    );
    return pipe(
      entry,
      switchCase(
        not(() => Object.hasOwn(order, step)),
        pipe(({ step }) => `Unknown middleware step: ${step}`, invalid),
        not(() => Object.hasOwn(rank, priority)),
        pipe(
          ({ priority }) => `Unknown middleware priority: ${priority}`,
          invalid,
        ),
        lt(index, 0),
        () => {
          this.entries.push(entry);
        },
        () => override,
        () => {
          this.entries[index] = entry;
        },
        pipe(({ name }) => `Duplicate middleware name: ${name}`, invalid),
      ),
    );
  },
  remove(target) {
    const previous = this.entries.length;
    this.entries = this.entries.filter(
      and(
        not(eq(get("name"), target)),
        not(eq(get("middleware"), () => target)),
      ),
    );
    return gt(previous, this.entries.length)();
  },
  use(plugin) {
    plugin.applyToStack(this);
  },
});

// Stable ordering keeps client middleware before command middleware at equal priority.
const resolve =
  ({ entries, context }) =>
  (steps, terminal) =>
    pipe(
      entries,
      filter(({ step }) => steps.includes(step)),
      reduceRight(
        (next, { middleware }) => middleware(next, context),
        () => terminal,
      ),
    );

const httpRequest = ({ url, ...request }) => ({
  ...request,
  protocol: url.protocol,
  hostname: url.hostname,
  path: url.pathname,
});

const httpResponse = (response) => ({
  statusCode: response.status,
  headers: Object.fromEntries(response.headers),
  body: response.body,
});

const URL_FIELDS = ["protocol", "hostname", "port", "path", "query"];

const toFields = all({
  protocol: get("protocol"),
  hostname: get("hostname"),
  port: get("port"),
  path: get("pathname"),
  query: () => "",
});

// A field may be missing from a new request.
const changedFields = ({ request, current }) =>
  pipe(
    URL_FIELDS,
    filter(
      pipe(
        all({
          before: (field) => pipe(current, get([field])),
          after: (field) => pipe(request, get([field])),
        }),
        and(
          pipe(get("after"), isNotEmpty),
          not(eq(get("before"), pipe(get("after"), String))),
        ),
      ),
    ),
  );

const checkUrl = (url) =>
  pipe(
    all({ request: get("request"), current: () => toFields(url) }),
    changedFields,
    unless(isEmpty, (fields) =>
      invalid(
        `A middleware cannot change the URL of a request: ${fields.join(", ")}. ` +
          "Use the endpoint or the requestHandler of the client.",
      ),
    ),
  );

const requestWith = (url) =>
  pipe(tap(checkUrl(url)), ({ request: { method, headers, body } }) => ({
    url,
    method,
    headers,
    body,
  }));

const nativeResponse = ({ statusCode, headers, body }) =>
  new Response(body, { status: statusCode, headers });

// State belongs to one send, even if a command is reused concurrently.
class Execution {
  constructor({ entries, command, clientName }) {
    this.wrap = resolve({
      entries: entries.toSorted(
        (left, right) => position(left) - position(right),
      ),
      context: {
        clientName,
        commandName: command.constructor.name,
      },
    });
  }

  compose(input, sign, send, read) {
    return (request) => this.attempt({ input, sign, send, read, request });
  }

  attempt({ input, sign, send, read, request }) {
    const toRequest = requestWith(request.url);
    const transmit = this.wrap(
      ["deserialize"],
      pipe(toRequest, send, httpResponse, objOf("response")),
    );
    const finalize = this.wrap(
      ["finalizeRequest"],
      pipe(
        transmit,
        all({
          response: get("response"),
          output: pipe(get("response"), nativeResponse, read),
        }),
      ),
    );
    const build = this.wrap(
      ["serialize", "build"],
      pipe(
        toRequest,
        sign,
        all({ input: () => input, request: httpRequest }),
        finalize,
      ),
    );
    return pipe(
      request,
      all({ input: () => input, request: httpRequest }),
      build,
      tap(({ response }) => {
        this.response = response;
      }),
      get("output"),
    );
  }

  run({ command, send }) {
    const initialize = this.wrap(["initialize"], ({ input }) =>
      pipe(
        command,
        assign({
          input: () => input,
          composeRequest:
            () =>
            (...steps) =>
              this.compose(input, ...steps),
        }),
        send,
        (output) => ({ response: this.response, output }),
      ),
    );
    return pipe(command, pick(["input"]), initialize, get("output"));
  }
}

const dispatch = (args) => new Execution(args).run(args);

export const sendWithMiddleware =
  ({ clientName, stack, send }) =>
  (command) =>
    pipe(
      [...stack.entries, ...pipe(command, get("middlewareStack.entries", []))],
      switchCase(
        isEmpty,
        () => send(command),
        (entries) =>
          Promise.try(dispatch, { entries, command, clientName, send }),
      ),
    );
