import { compose, reject } from "riocuru";

// Rejects with a message made from the input. The name of the error is the one
// of the AWS SDK, for the code which checks it.
const toError = (properties) => (message) =>
  Object.assign(new Error(message), {
    name: "CredentialsProviderError",
    ...properties,
  });

export const fail = (describe) => compose(reject, toError({}), describe);

// fromNodeProviderChain goes on after this error, as the AWS SDK.
export const failNext = (describe) =>
  compose(reject, toError({ tryNextLink: true }), describe);
