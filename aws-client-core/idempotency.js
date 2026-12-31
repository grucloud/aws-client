import { and, eq, get, switchCase } from "riocuru";

const isWithoutToken = and(
  get("token"),
  eq(({ token, input }) => input[token], undefined),
);

// The same token for all the attempts: AWS runs the operation once.
export const addToken = switchCase(
  isWithoutToken,
  ({ token, input }) => ({ ...input, [token]: crypto.randomUUID() }),
  get("input"),
);
