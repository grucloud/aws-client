import { createHash, createHmac } from "node:crypto";
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  all,
  assign,
  callProp,
  get,
  keys,
  map,
  omit,
  pipe,
  switchCase,
  tap,
} from "riocuru";
import { ALWAYS_UNSIGNABLE_HEADERS, SignatureV4 } from "@smithy/signature-v4";
import { expect } from "../../test/mock.js";
import { sign } from "../sign.js";

const PATTERNS = ["proxy-authorization", "proxy-a", "sec-fetch-mode"];

// They only look like the ones which are left out.
const SIGNED = {
  "content-type": "text/plain",
  "x-amz-meta-user-agent": "a",
  "x-proxy-a": "a",
  "x-sec-a": "a",
  security: "a",
};

// authorization is replaced by the signature.
const LEFT_OUT = pipe(
  ALWAYS_UNSIGNABLE_HEADERS,
  omit(["authorization"]),
  keys,
  callProp("concat", PATTERNS),
  map((name) => [name, "a"]),
  Object.fromEntries,
);

const DATE = new Date(0);

const CONTEXT = {
  service: "sns",
  region: "us-east-1",
  credentials: { accessKeyId: "TEST", secretAccessKey: "secret" },
};

const newHash = () => createHash("sha256");

// The AWS SDK creates it with new, with a secret or not.
const createSha256 = switchCase(
  Boolean,
  (secret) => createHmac("sha256", secret),
  newHash,
);

const Sha256 = function (secret) {
  return createSha256(secret);
};

const signWithSdk = (headers) =>
  new SignatureV4({ ...CONTEXT, sha256: Sha256, applyChecksum: false }).sign(
    {
      method: "POST",
      protocol: "https:",
      hostname: "sns.us-east-1.amazonaws.com",
      path: "/",
      query: {},
      headers: { ...headers, host: "sns.us-east-1.amazonaws.com" },
      body: "a",
    },
    { signingDate: DATE },
  );

const signWithOurs = (headers) =>
  sign({
    ...CONTEXT,
    method: "POST",
    url: new URL("https://sns.us-east-1.amazonaws.com/"),
    headers,
    body: "a",
    date: DATE,
  });

test("the headers that a proxy may change are sent without a signature, as with the AWS SDK", () =>
  pipe(
    { ...SIGNED, ...LEFT_OUT },
    all({
      ours: signWithOurs,
      theirs: pipe(signWithSdk, get("headers")),
    }),
    tap(({ ours, theirs }) => assert.deepEqual({ ...ours }, { ...theirs })),
    assign({
      names: pipe(
        get("ours.authorization"),
        callProp("match", /SignedHeaders=([^,]+)/),
        get("1"),
      ),
    }),
    get("names"),
    expect(
      "content-type;host;security;x-amz-date;x-amz-meta-user-agent;x-proxy-a;x-sec-a",
    ),
  ));
