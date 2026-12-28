import { compose, reject, tap } from "riocuru";

// Rejects with a message made from the input. The name of the error is the one
// of the AWS SDK, for the code which checks it.
const toError = (properties) => (message) =>
  Object.assign(new Error(message), {
    name: "CredentialsProviderError",
    tryNextLink: true,
    ...properties,
  });

// As in the AWS SDK, tryNextLink tells a chain of providers to go on after the error.
export const failWith = (properties) => (describe) =>
  compose(reject, toError(properties), describe);

export const fail = failWith({});

export const failLast = failWith({ tryNextLink: false });

// The errors of a profile without credentials: only these ones let
// fromNodeProviderChain go on.
const missing = new WeakSet();

export const isMissing = (error) => missing.has(error);

const mark = tap((error) => missing.add(error));

export const failMissing = (describe) =>
  compose(reject, mark, toError({}), describe);
