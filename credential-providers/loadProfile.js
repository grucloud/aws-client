import { all, assign, identity, pipe } from "riocuru";
import {
  findProfile,
  loadFiles,
  profileName,
} from "@grucloud/node-config-provider/profiles.js";

// options => { options, files, name, profile }
export const loadProfile = pipe(
  all({ options: identity, files: loadFiles, name: profileName }),
  assign({ profile: ({ files, name }) => findProfile(files)(name) }),
);
