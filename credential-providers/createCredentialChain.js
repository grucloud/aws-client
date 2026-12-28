import {
  and,
  assign,
  get,
  isEmpty,
  not,
  pipe,
  reject,
  switchCase,
  tryCatch,
  when,
} from "riocuru";

const noProvider = () =>
  reject(
    Object.assign(new Error("No providers in chain"), {
      name: "ProviderError",
      tryNextLink: false,
    }),
  );

const callFirst = ({ providers: [provider, ...providers], properties }) =>
  pipe(
    properties,
    tryCatch(provider, (error) =>
      pipe(
        { error, providers, properties },
        switchCase(
          and(get("error.tryNextLink"), get("providers.length")),
          callFirst,
          pipe(get("error"), reject),
        ),
      ),
    ),
  );

// The credentials of the first provider which has some. As in the AWS SDK, it goes on
// after an error with tryNextLink.
export const propertyProviderChain =
  (...providers) =>
  (properties) =>
    pipe(
      { providers, properties },
      switchCase(pipe(get("providers"), isEmpty), noProvider, callFirst),
    );

const FIVE_MINUTES = 5 * 60e3;

const addExpiration = (state) =>
  when(
    and(() => state.duration, not(get("expiration"))),
    assign({ expiration: () => new Date(Date.now() + state.duration) }),
  );

/* eslint-disable riocuru/no-block-arrow, riocuru/no-imperative-control-flow, riocuru/no-strict-equality -- As in the AWS SDK, expireAfter throws at once and returns the chain. */
// The same, with expireAfter(milliseconds) for the credentials which have no expiration
export const createCredentialChain = (...providers) => {
  const state = {};
  const chain = pipe(propertyProviderChain(...providers), addExpiration(state));
  chain.expireAfter = (duration) => {
    if (duration < FIVE_MINUTES) {
      throw new Error(
        "@aws-sdk/credential-providers - createCredentialChain(...).expireAfter(ms) may not be called with a duration lower than five minutes.",
      );
    }
    state.duration = duration;
    return chain;
  };
  return chain;
};
