import {
  pipe,
  assign,
  applyTo,
  eq,
  get,
  isFunction,
  map,
  memoize,
  switchCase,
  tap,
  tryCatch,
  when,
} from "riocuru";
import { loadFiles, profileName } from "./profiles.js";

const readFiles = pipe(loadFiles, map(Object.fromEntries));

const preferCredentials = eq(get("preferredFile"), "credentials");

// The selector gets the profile, and all the sections of the preferred file.
const fromFiles = pipe(
  assign({ files: readFiles, name: profileName }),
  assign({
    config: ({ files, name }) => files.config[name],
    credentials: ({ files, name }) => files.credentials[name],
  }),
  assign({
    profile: switchCase(
      preferCredentials,
      ({ config, credentials }) => ({ ...config, ...credentials }),
      ({ config, credentials }) => ({ ...credentials, ...config }),
    ),
    sections: switchCase(
      preferCredentials,
      get("files.credentials"),
      get("files.config"),
    ),
  }),
  ({ configFileSelector, profile, sections }) =>
    configFileSelector(profile, sections),
);

const fromEnvironment = ({
  environmentVariableSelector,
  signingName,
  logger,
}) => environmentVariableSelector(process.env, { signingName, logger });

const fromDefault = pipe(get("default"), when(isFunction, applyTo()));

// A selector which is missing or throws finds nothing.
const attempt = (read) => assign({ value: tryCatch(read, () => undefined) });

const isMissing = eq(get("value"), undefined);

const load = pipe(
  attempt(fromEnvironment),
  when(isMissing, attempt(fromFiles)),
  when(isMissing, assign({ value: fromDefault })),
  get("value"),
);

const refreshable = (read) =>
  pipe(tap(when(get("forceRefresh"), () => read.cache.clear())), () => read());

// Like loadConfig of @smithy/node-config-provider: the environment, then the
// files, then the default. The value is read once, and again with forceRefresh.
// eslint-disable-next-line riocuru/no-multiple-params -- The API of the AWS SDK.
export const loadConfig = (selectors, configuration = {}) =>
  pipe(
    { ...selectors, ...configuration },
    (options) => () => Promise.try(load, options),
    memoize({ resolver: () => "value" }),
    refreshable,
  );
