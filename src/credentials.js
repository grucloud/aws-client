import {
  pipe,
  get,
  gt,
  and,
  or,
  not,
  switchCase,
  tap,
  tryCatch,
} from "riocuru";

// Renew the credentials before they expire, as the AWS SDK does.
const margin = 5 * 60e3;

const expiresLater = (clock) =>
  pipe(
    get("value.expiration"),
    (expiration) => new Date(expiration),
    gt((expiration) => expiration - margin, clock),
  );

const isPermanent = and(get("value"), not(get("value.expiration")));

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
// sent at the same time share one call. An error is not kept. Credentials without
// expiration are only kept with keepPermanent.
export const cacheCredentials =
  ({ clock, keepPermanent = false, state = {} }) =>
  (provider) =>
  () =>
    pipe(
      state,
      switchCase(
        or(
          expiresLater(clock),
          and(() => keepPermanent, isPermanent),
        ),
        get("value"),
        () => (state.pending ??= load({ state, provider })),
      ),
    );
