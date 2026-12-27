import {
  filterOut,
  isEmpty,
  keys,
  tap,
  unless,
  all,
  first,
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
  lt,
} from "riocuru";

import { operationOf } from "./schema.js";
import * as json from "./json.js";
import * as query from "./query.js";
import * as xmlRest from "./restXml.js";
import * as xml from "./xml.js";
import { sign, signUrl } from "./sign.js";
import { cacheCredentials } from "./credentials.js";
import { partition } from "./partitions.js";

export { cacheCredentials, partition };

const invalid = (message) => () => reject(new TypeError(message));

const headersFor = switchCase(get("unsigned"), get("headers"), sign);

const post =
  ({ contentType, encode }) =>
  ({ path = "/", url, ...request }) =>
    pipe(request, encode, (body) => ({
      method: "POST",
      url: new URL(path, url),
      headers: { "content-type": contentType },
      body,
    }));

const awsQuery = {
  toRequest: post({
    contentType: "application/x-www-form-urlencoded; charset=utf-8",
    encode: query.encode,
  }),
  read: xml.read,
  redirect: "error",
};

const restJson = {
  toRequest: post({ contentType: "application/json", encode: json.encode }),
  read: json.read,
  redirect: "error",
};

const restXml = {
  toRequest: xmlRest.toRequest,
  read: xmlRest.read,
  // S3 answers 301 for another region, and tells which one.
  redirect: "manual",
};

const encodeAndSend = ({ protocol, transport, clock, signal, ...config }) =>
  pipe(
    config,
    protocol.toRequest,
    assign({
      headers: pipe(
        (request) => ({ ...config, ...request, date: clock() }),
        headersFor,
      ),
    }),
    ({ url, ...request }) =>
      transport(url, { ...request, signal, redirect: protocol.redirect }),
    protocol.read(config),
  );

const urlHeaders = (names) =>
  reject(new TypeError(`A signed URL cannot have the headers ${names}`));

// A signed URL is opened without these headers.
const checkHeaders = pipe(
  get("headers"),
  keys,
  filterOut(eq("x-amz-content-sha256")),
  unless(isEmpty, urlHeaders),
);

const WEEK = 7 * 24 * 3600;

const checkExpiration = when(
  pipe(get("expiresIn"), lt(WEEK)),
  invalid(`A signed URL expires in at most ${WEEK} seconds, one week`),
);

const encodeAndSignUrl = ({ protocol, clock, ...config }) =>
  pipe(
    config,
    tap(checkExpiration),
    protocol.toRequest,
    tap(checkHeaders),
    ({ method, url }) => ({ ...config, method, url, date: clock() }),
    signUrl,
  );

const withCredentials = (send) =>
  pipe(
    assign({
      credentials: pipe(get("credentials"), when(isFunction, applyTo())),
    }),
    switchCase(
      or(
        not(get("credentials.accessKeyId")),
        not(get("credentials.secretAccessKey")),
      ),
      invalid("Missing AWS credentials"),
      send,
    ),
  );

const request = switchCase(
  get("unsigned"),
  encodeAndSend,
  withCredentials(encodeAndSend),
);

const requestUrl = withCredentials(encodeAndSignUrl);

// See README.md for the format of the operations of each protocol.
const describe = switchCase(
  not(Array.isArray),
  (operation) => ({ operation, protocol: restXml }),
  all({
    shape: first,
    output: get("1"),
    path: get("2"),
    protocol: switchCase(
      get("2"),
      () => restJson,
      () => awsQuery,
    ),
  }),
);

const invoke =
  ({ model, send, lookup = operationOf(model) }) =>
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
            ...describe(lookup(action)),
            namespace: model.xmlNamespace,
            signal: options.abortSignal,
            expiresIn: options.expiresIn ?? 900,
          }),
          send,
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
    send = request,
    ec2Query = false,
    endpointForRegion = endpointFor(service),
    signingRegion = identity,
  }) =>
  ({
    region,
    credentials,
    endpoint,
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
        url: () => new URL(endpoint ?? endpointForRegion(region)),
        isCustom: () => Boolean(endpoint),
      }),
      switchCase(
        pipe(get("url"), invalidUrl),
        () => badEndpoint,
        invoke({ model, send }),
      ),
    );

export const client = (definition) =>
  switchCase(get("region"), create(definition), () => noRegion);

// Gives a signed URL instead of sending the request. Only for the REST-XML protocol.
export const presigner = (definition) =>
  client({ ...definition, send: requestUrl });
