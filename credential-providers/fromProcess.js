import { get, not, pipe, switchCase } from "riocuru";
import { loadProfile } from "./loadProfile.js";
import { fail } from "./fail.js";
import { provide } from "./keep.js";
import { fromProcess as runProcess } from "./sources.js";

// The credentials of the credential_process of a profile. As in the AWS SDK, they are not
// kept: a client does it.
export const fromProcess = provide(
  pipe(
    loadProfile,
    switchCase(
      not(get("profile")),
      fail(
        ({ name }) =>
          `Profile ${name} could not be found in shared credentials file.`,
      ),
      not(get("profile.credential_process")),
      fail(({ name }) => `Profile ${name} did not contain credential_process.`),
      runProcess,
    ),
  ),
);
