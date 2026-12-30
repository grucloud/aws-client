import test from "node:test";
import assert from "node:assert/strict";
import { pipe, tap, get, all, callProp, reject } from "riocuru";
import * as bindings from "@grucloud/aws-client-sts";
import { config, expect, mock } from "../../../test/mock.js";
import { byName } from "../../../test/model.js";

const sts = byName(bindings)(bindings.sts);

const identity = sts({
  ...config,
  fetch: mock({
    host: "sts.eu-west-1.amazonaws.com",
    scope: "/eu-west-1/sts/aws4_request",
    params: { Action: "GetCallerIdentity", Version: "2011-06-15" },
    xml: "<GetCallerIdentityResponse><GetCallerIdentityResult><Account>0123</Account></GetCallerIdentityResult></GetCallerIdentityResponse>",
  }),
});

test("STS regional endpoint and account string", () =>
  pipe("GetCallerIdentity", identity, get("Account"), expect("0123")));

const role = {
  RoleArn: "arn:aws:iam::123456789012:role/demo",
  RoleSessionName: "demo",
};

const assume = sts({
  ...config,
  fetch: mock({
    host: "sts.eu-west-1.amazonaws.com",
    scope: "/eu-west-1/sts/aws4_request",
    params: {
      Action: "AssumeRole",
      Version: "2011-06-15",
      ...role,
      "Tags.member.1.Key": "team",
      "Tags.member.1.Value": "demo",
    },
    xml: "<AssumeRoleResponse><AssumeRoleResult><Credentials><AccessKeyId>TEST</AccessKeyId><Expiration>2030-01-01T00:00:00Z</Expiration></Credentials></AssumeRoleResult></AssumeRoleResponse>",
  }),
});

test("STS AssumeRole serializes tags and decodes credential expiration", () =>
  pipe(
    "AssumeRole",
    (action) =>
      assume(action, { ...role, Tags: [{ Key: "team", Value: "demo" }] }),
    get("Credentials"),
    expect({ AccessKeyId: "TEST", Expiration: new Date("2030-01-01") }),
  ));

const credentialsXml =
  "<Credentials><AccessKeyId>ASIA</AccessKeyId><SecretAccessKey>s</SecretAccessKey><SessionToken>t</SessionToken></Credentials>";

// The whole request, to be sure that nothing of a signature is left
const unsigned = ({ action, params }) =>
  sts({
    region: "eu-west-1",
    credentials: () => reject(new Error("unexpected call of the provider")),
    fetch: (...[{ href }, { headers, body }]) =>
      pipe(
        body,
        (body) => new URLSearchParams(body),
        Object.fromEntries,
        (sent) => ({ href, headers, sent }),
        expect({
          href: "https://sts.eu-west-1.amazonaws.com/",
          headers: {
            "content-type": "application/x-www-form-urlencoded; charset=utf-8",
          },
          sent: { Action: action, Version: "2011-06-15", ...params },
        }),
        () =>
          new Response(
            `<${action}Response><${action}Result>${credentialsXml}</${action}Result></${action}Response>`,
          ),
      ),
  })(action, params);

const expected = {
  AccessKeyId: "ASIA",
  SecretAccessKey: "s",
  SessionToken: "t",
};

const token = { ...role, WebIdentityToken: "a.b.c" };

test("STS AssumeRoleWithWebIdentity is not signed", () =>
  pipe(
    { action: "AssumeRoleWithWebIdentity", params: token },
    unsigned,
    get("Credentials"),
    expect(expected),
  ));

const saml = {
  RoleArn: "arn:aws:iam::123456789012:role/demo",
  PrincipalArn: "arn:aws:iam::123456789012:saml-provider/demo",
  SAMLAssertion: "PHNhbWw+",
};

test("STS AssumeRoleWithSAML is not signed", () =>
  pipe(
    { action: "AssumeRoleWithSAML", params: saml },
    unsigned,
    get("Credentials"),
    expect(expected),
  ));

test("STS works without credentials only for the unsigned operations", () =>
  assert.rejects(
    sts({
      region: "eu-west-1",
      fetch: () => reject(new Error("unexpected network request")),
    })("AssumeRole", role),
    /Missing AWS credentials/,
  ));

const reply = (action) =>
  pipe(
    {
      AssumeRoleWithWebIdentity: credentialsXml,
      GetCallerIdentity: "<Account>0123</Account>",
    },
    get(action),
    (content) =>
      new Response(
        `<${action}Response><${action}Result>${content}</${action}Result></${action}Response>`,
      ),
  );

const answers = (...[, { headers, body }]) =>
  pipe(
    body,
    (body) => new URLSearchParams(body),
    callProp("get", "Action"),
    tap((action) =>
      assert.equal(
        headers["x-amz-security-token"],
        { GetCallerIdentity: "t" }[action],
      ),
    ),
    reply,
  );

const base = { region: "eu-west-1", fetch: answers };

const webIdentity = () =>
  pipe(
    "AssumeRoleWithWebIdentity",
    (action) => sts(base)(action, token),
    get("Credentials"),
    all({
      accessKeyId: get("AccessKeyId"),
      secretAccessKey: get("SecretAccessKey"),
      sessionToken: get("SessionToken"),
    }),
  );

test("STS AssumeRoleWithWebIdentity as a credentials provider", () =>
  pipe(
    "GetCallerIdentity",
    sts({ ...base, credentials: webIdentity }),
    get("Account"),
    expect("0123"),
  ));
