import {
  pipe,
  assign,
  get,
  gt,
  identity,
  lt,
  and,
  or,
  not,
  switchCase,
  tap,
  tryCatch,
  when,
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

// A call which started before the last one does not replace its credentials.
const keep = ({ state, order }) =>
  tap(
    when(
      lt(() => state.kept ?? 0, order),
      (value) => {
        state.value = value;
        state.kept = order;
      },
    ),
  );

const nextOrder = ({ state }) => (state.order = (state.order ?? 0) + 1);

// Promise.try: the cleanup must follow the assignment of the call, even when the
// provider is synchronous.
const load = pipe(
  assign({ order: nextOrder }),
  ({ state, order, provider, options, call }) =>
    tryCatch(
      pipe(() => Promise.try(provider, options), keep({ state, order })),
      undefined,
      () => (state[call] = undefined),
    )(),
);

const createCache =
  ({ clock, keepPermanent = false, margin = MARGIN, state = {} }) =>
  (provider) =>
  (options) =>
    pipe(
      state,
      switchCase(
        // Not a call which is already sent: it may give the refused credentials.
        () => options?.forceRefresh,
        () =>
          (state.forced ??= load({ state, provider, options, call: "forced" })),
        or(
          expiresLater({ clock, margin }),
          and(() => keepPermanent, isPermanent),
        ),
        get("value"),
        // Not in a condition: it would wait for the call.
        () =>
          state.forced ??
          (state.pending ??= load({
            state,
            provider,
            options,
            call: "pending",
          })),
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
