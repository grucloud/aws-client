import {
  applyTo,
  callProp,
  filter,
  forEach,
  get,
  isEmpty,
  memoize,
  noop,
  pipe,
  switchCase,
} from "riocuru";
import { cacheCredentials } from "@grucloud/aws-client-core";
import { profileName } from "@grucloud/node-config-provider/profiles.js";

// Keeps the credentials of a source until shortly before they expire.
const keepSource = (source) =>
  pipe(
    {
      clock: () => new Date(),
      keepPermanent: true,
      canInvalidate: true,
    },
    cacheCredentials,
    applyTo(source),
  );

// A client calls its provider with its configuration: its profile is the one of the
// provider which has none, and the requests to STS follow its region and its requestHandler.
const withCaller = ({ options, properties }) => ({
  ...options,
  ownProfile: options.profile,
  profile: options.profile ?? properties?.callerClientConfig?.profile,
  callerClientConfig: properties?.callerClientConfig,
});

// A function which takes the options, and the configuration of the client in
// callerClientConfig => a provider of the AWS SDK
export const provide =
  (load) =>
  (options = {}) =>
  (properties) =>
    load(withCaller({ options, properties }));

export const keep =
  (load) =>
  (options = {}) =>
    keepSource(provide(load)(options));

const invalidateAll = (providers) => (refused) =>
  pipe(providers, forEach(callProp("invalidate", refused)), noop);

const invalidate = ({ cache }) =>
  pipe(
    [...cache.values()],
    filter(get("invalidate")),
    switchCase(isEmpty, undefined, invalidateAll),
  );

const callProfile =
  ({ options, providerOf }) =>
  (properties) =>
    pipe(
      { options, properties },
      withCaller,
      profileName,
      providerOf,
      applyTo(properties),
    );

const addCache = ({ options, providerOf }) =>
  Object.defineProperties(callProfile({ options, providerOf }), {
    memoized: { value: true },
    invalidate: { get: () => invalidate(providerOf) },
  });

// The clients which share a provider may have different profiles.
export const keepByProfile =
  (load) =>
  (options = {}) =>
    addCache({ options, providerOf: memoize()(() => keep(load)(options)) });
