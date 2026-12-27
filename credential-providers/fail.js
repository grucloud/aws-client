import { compose, reject } from "riocuru";

// Rejects with a message made from the input. The name of the error is the one
// of the AWS SDK, for the code which checks it.
const toError = (message) =>
  Object.assign(new Error(message), { name: "CredentialsProviderError" });

export const fail = (describe) => compose(reject, toError, describe);
