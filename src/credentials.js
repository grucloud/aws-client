import {
  pipe,
  get,
  gt,
  identity,
  and,
  or,
  not,
  switchCase,
  tap,
  tryCatch,
} from "riocuru";

// Renew the credentials before they expire, as the AWS SDK does.
const MARGIN = 5 * 60e3;

const expiresLater = ({ clock, margin }) =>
  pipe(
    get("value.expiration"),
    (expiration) => new Date(expiration),
    gt((expiration) => expiration - margin, clock),
  );

const isPermanent = and(get("value"), not(get("value.expiration")));

// Promise.try: the cleanup must follow the assignment of pending, even when the
// provider is synchronous.
const load = ({ state, provider, options }) =>
  tryCatch(
    pipe(
      () => Promise.try(provider, options),
      tap((value) => (state.value = value)),
    ),
    undefined,
    () => (state.pending = undefined),
  )();

const createCache =
  ({ clock, keepPermanent = false, margin = MARGIN, state = {} }) =>
  (provider) =>
  (options) =>
    pipe(
      state,
      switchCase(
        and(
          not(() => options?.forceRefresh),
          or(
            expiresLater({ clock, margin }),
            and(() => keepPermanent, isPermanent),
          ),
        ),
        get("value"),
        () => (state.pending ??= load({ state, provider, options })),
      ),
    );

// Keeps what a provider returns until shortly before its expiration, or until a call with
// { forceRefresh: true }. Requests sent at the same time share one call. An error is not
// kept. Credentials without expiration are only kept with keepPermanent.
// As in the AWS SDK, memoized tells that a provider already does it.
export const cacheCredentials = (options) =>
  switchCase(
    get("memoized"),
    identity,
    pipe(createCache(options), (provider) =>
      Object.defineProperty(provider, "memoized", { value: true }),
    ),
  );
