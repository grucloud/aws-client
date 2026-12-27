import { pipe, get, gt, switchCase, tap, tryCatch } from "riocuru";

// Renew the credentials before they expire, as the AWS SDK does.
const margin = 5 * 60e3;

const isFresh = (clock) =>
  pipe(
    get("value.expiration"),
    (expiration) => new Date(expiration),
    gt((expiration) => expiration - margin, clock),
  );

// Promise.try: the cleanup must follow the assignment of pending, even when the
// provider is synchronous.
const load = ({ state, provider }) =>
  tryCatch(
    pipe(
      () => Promise.try(provider),
      tap((value) => (state.value = value)),
    ),
    undefined,
    () => (state.pending = undefined),
  )();

// Keeps what a provider returns until shortly before its expiration. Requests
// sent at the same time share one call. An error is not kept, and neither are
// credentials without expiration.
export const cacheCredentials =
  ({ clock, state = {} }) =>
  (provider) =>
  () =>
    pipe(
      state,
      switchCase(
        isFresh(clock),
        get("value"),
        () => (state.pending ??= load({ state, provider })),
      ),
    );
