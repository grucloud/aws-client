import { assign, get, pick, pipe, when, not } from "riocuru";
import { failLast } from "./fail.js";
import { keep } from "./keep.js";
import { fromContainer, fromInstance, hasContainer } from "./remote.js";

// The role of a container: the address and the token are options, or variables.
export const fromHttp = keep(fromContainer);

// The same, with the variables only
export const fromContainerMetadata = keep(
  pipe(
    when(
      not(hasContainer),
      failLast(
        () =>
          "The container metadata credential provider cannot be used unless the AWS_CONTAINER_CREDENTIALS_RELATIVE_URI or AWS_CONTAINER_CREDENTIALS_FULL_URI environment variable is set",
      ),
    ),
    pick(["timeout", "maxRetries"]),
    assign({ maxRetries: get("maxRetries", 0) }),
    fromContainer,
  ),
);

// The role of an EC2 instance
export const fromInstanceMetadata = keep(fromInstance);
