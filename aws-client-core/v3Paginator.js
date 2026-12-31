import { and, eq, get, identity, not, or, pipe, reject, unless } from "riocuru";

const checkClient = unless(
  ({ client, Client }) => client instanceof Client,
  ({ Client }) =>
    reject(new Error(`Invalid client, expected instance of ${Client.name}`)),
);

const hasNext = and(
  get("next"),
  or(not(get("config.stopOnSameToken")), not(eq(get("next"), get("token")))),
);

// The pages of an operation, as the AWS SDK gives them: the fields of the input and of the
// output which have the token, and the one which has the size of a page.
// paginateListTopics({ client, pageSize, startingToken }, input) => the outputs, one by one
/* eslint-disable riocuru/no-multiple-params, riocuru/no-imperative-control-flow, riocuru/no-mutable-binding, riocuru/no-logical-operators -- The API of the AWS SDK: a generator, which asks for a page when the previous one is used. */
export const createPaginator = (
  { Client },
  Command,
  inputToken,
  outputToken,
  pageSize,
) =>
  async function* (config, input = {}, ...options) {
    const { client, withCommand = identity } = config;
    await checkClient({ client, Client });
    const size = pageSize && { [pageSize]: input[pageSize] ?? config.pageSize };
    let token = config.startingToken ?? input[inputToken];
    let isLast = false;
    while (!isLast) {
      const command = new Command({ ...input, ...size, [inputToken]: token });
      const page = await client.send(
        withCommand(command) ?? command,
        ...options,
      );
      yield page;
      const next = pipe(page, get(outputToken));
      isLast = !hasNext({ config, next, token });
      token = next;
    }
  };
