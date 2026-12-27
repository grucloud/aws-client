import {
  pipe,
  assign,
  get,
  when,
  isFunction,
  applyTo,
  reject,
  switchCase,
  or,
  not,
  identity,
  isIn,
  eq,
  prepend,
  includes,
} from "riocuru";

import { encode } from "./query.js";
import { read } from "./xml.js";
import { contentType, sign } from "./sign.js";
import { cacheCredentials } from "./credentials.js";
import { partition } from "./partitions.js";

export { cacheCredentials, partition };

const invalid = (message) => () => reject(new TypeError(message));

const headersFor = switchCase(
  get("unsigned"),
  () => ({ "content-type": contentType }),
  sign,
);

const send = ({
  unsigned,
  region,
  service,
  ec2Query,
  url,
  credentials,
  clock,
  transport,
  action,
  body,
  output,
  signal,
}) =>
  pipe(
    { unsigned, region, url, credentials, body, service },
    assign({ date: clock }),
    headersFor,
    (headers) =>
      transport(url, {
        method: "POST",
        headers,
        body,
        signal,
        redirect: "error",
      }),
    read({ action, shape: output, ec2Query }),
  );

const encodeAndSend = pipe(assign({ body: encode }), send);

const signedRequest = pipe(
  assign({
    credentials: pipe(get("credentials"), when(isFunction, applyTo())),
  }),
  switchCase(
    or(
      not(get("credentials.accessKeyId")),
      not(get("credentials.secretAccessKey")),
    ),
    invalid("Missing AWS credentials"),
    encodeAndSend,
  ),
);

const request = switchCase(get("unsigned"), encodeAndSend, signedRequest);

const invoke =
  (model) =>
  (config) =>
  // eslint-disable-next-line riocuru/no-multiple-params -- Public operation, input and optional transport settings.
  (action, input = {}, options = {}) =>
    pipe(
      action,
      switchCase(
        (action) => Object.hasOwn(model.operations, action),
        pipe(
          () => config,
          assign({
            action,
            input,
            version: model.version,
            unsigned: pipe(model, get("unsigned", []), includes(action)),
            shape: model.operations[action][0],
            output: model.operations[action][1],
            signal: options.abortSignal,
          }),
          request,
        ),
        invalid("Unknown " + config.service + " action: " + action),
      ),
    );

const noRegion = invalid("Missing AWS region");

const badEndpoint = invalid("Expected an HTTP(S) endpoint origin");

const invalidUrl = or(
  get("search"),
  get("hash"),
  get("username"),
  get("password"),
  not(eq(get("pathname"), "/")),
  pipe(get("protocol"), not(isIn(["https:", "http:"]))),
);

export const endpointFor = (service) => (region) =>
  pipe(
    region,
    partition,
    get("suffix"),
    prepend(`https://${service}.${region}.`),
  );

const create =
  ({
    service,
    model,
    ec2Query = false,
    endpointForRegion = endpointFor(service),
    signingRegion = identity,
  }) =>
  ({
    region,
    credentials,
    endpoint = endpointForRegion(region),
    fetch: transport = globalThis.fetch,
    clock = () => new Date(),
  }) =>
    pipe(
      { service, ec2Query, region, credentials, transport, clock },
      assign({
        region: pipe(get("region"), signingRegion),
        credentials: pipe(
          get("credentials"),
          when(isFunction, cacheCredentials({ clock })),
        ),
        url: () => new URL(endpoint),
      }),
      switchCase(
        pipe(get("url"), invalidUrl),
        () => badEndpoint,
        invoke(model),
      ),
    );

export const client = (definition) =>
  switchCase(get("region"), create(definition), () => noRegion);
