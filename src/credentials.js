import {
  pipe,
  assign,
  eq,
  get,
  gt,
  identity,
  lt,
  noop,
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
  ({ clock, keepPermanent = false, margin = MARGIN, state }) =>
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

// AWS refused this key before its expiration: the next call loads the credentials again.
// A source which gives the same key again is not asked at each request.
const PAUSE = 60e3;

const isRefusedAgain = and(
  eq(get("state.refused.accessKeyId"), get("accessKeyId")),
  lt(get("time"), ({ state }) => state.refused.time + PAUSE),
);

const refuse = ({ state, accessKeyId, time }) => {
  state.refused = { accessKeyId, time };
  state.value = { ...state.value, expiration: new Date(0) };
};

const invalidate = ({ state, clock }) =>
  pipe(
    ({ accessKeyId }) => ({ state, accessKeyId, time: Number(clock()) }),
    when(
      and(
        eq(get("state.value.accessKeyId"), get("accessKeyId")),
        not(isRefusedAgain),
      ),
      refuse,
    ),
    noop,
  );

// As in the AWS SDK, only the credentials which can be renewed have invalidate.
const addInvalidate = (options) => (provider) =>
  Object.defineProperty(provider, "invalidate", {
    get: () =>
      pipe(
        options,
        switchCase(
          and(get("canInvalidate"), get("state.value.expiration")),
          () => invalidate(options),
          undefined,
        ),
      ),
  });

// Keeps what a provider returns until shortly before its expiration, or until a call with
// { forceRefresh: true }. Requests sent at the same time share one call. An error is not
// kept. Credentials without expiration are only kept with keepPermanent.
// canInvalidate: its invalidate({ accessKeyId }) forgets the credentials that AWS refuses.
// As in the AWS SDK, memoized tells that a provider already does it.
export const cacheCredentials = ({ state = {}, ...options }) =>
  switchCase(
    get("memoized"),
    identity,
    pipe(
      createCache({ ...options, state }),
      addInvalidate({ ...options, state }),
      (provider) =>
        Object.defineProperty(provider, "memoized", { value: true }),
    ),
  );
