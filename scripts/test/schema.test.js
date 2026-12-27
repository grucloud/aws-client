import { test } from "node:test";
import assert from "node:assert/strict";
import { pipe, get, tap, size } from "riocuru";
import { select } from "../schema.js";
import { build, compile } from "../compile.js";
import { fetchModel, downloadModels } from "../download.js";

const expect = (expected) => (value) => assert.deepEqual(value, expected);

test("select a single service case-insensitively", () =>
  pipe(["SNS"], select, expect([{ service: "sns", path: undefined }])));

test("--all selects each supported client once", () =>
  pipe(
    ["--all"],
    select,
    expect([
      { service: "account" },
      { service: "ec2" },
      { service: "iam" },
      { service: "sns" },
      { service: "sts" },
    ]),
  ));

test("local files preserve case and default to SNS", () =>
  pipe(
    ["Model.json"],
    select,
    expect([{ service: "sns", path: "Model.json" }]),
  ));

test("explicit local file", () =>
  pipe(
    ["iam", "IAM.json"],
    select,
    expect([{ service: "iam", path: "IAM.json" }]),
  ));

test("unknown service", () => assert.rejects(select(["unknown"]), /Usage/));

test("no arguments selects every client", () =>
  pipe([], select, size, expect(5)));

test("--all cannot use a single input file", () =>
  assert.rejects(select(["--all", "model.json"]), /Usage/));

const stub = (reply) =>
  tap(({ mock }) => mock.method(globalThis, "fetch", reply));

const model = {
  shapes: {
    "com.amazonaws.sns#SNS": { type: "service", version: "2010-03-31" },
  },
};

test(
  "download the selected model without compiling",
  pipe(
    stub(
      pipe(
        expect(
          "https://raw.githubusercontent.com/aws/api-models-aws/main/models/sns/service/2010-03-31/sns-2010-03-31.json",
        ),
        () => Response.json(model),
      ),
    ),
    () => ({ service: "sns" }),
    fetchModel,
    get("raw"),
    JSON.parse,
    expect(model),
  ),
);

test("reject non-success HTTP responses", (context) =>
  assert.rejects(
    pipe(
      context,
      stub(() => new Response(null, { status: 503 })),
      () => ({ service: "iam" }),
      fetchModel,
    ),
    /iam.*HTTP 503/,
  ));

test("reject a different service model", (context) =>
  assert.rejects(
    pipe(
      context,
      stub(() => Response.json(model)),
      () => ({ service: "sts" }),
      fetchModel,
    ),
    /does not match/,
  ));

test("download rejects local input", () =>
  assert.rejects(downloadModels(["sns", "file.json"]), /Usage/));

test("missing input suggests the download command", () =>
  assert.rejects(
    build({ service: "sns", path: "missing-model.json" }),
    /npm run download -- sns/,
  ));

test(
  "compile reads a local model without fetching",
  pipe(
    stub(() => assert.fail("unexpected network request")),
    () => ({ service: "sns", path: new URL("./model.json", import.meta.url) }),
    build,
    get("data"),
    JSON.parse,
    expect({ version: "2010-03-31", operations: {} }),
  ),
);

const operation = {
  type: "operation",
  input: { target: "smithy.api#Unit" },
  output: { target: "smithy.api#Unit" },
};

const mixed = {
  shapes: {
    ...model.shapes,
    "com.amazonaws.sns#Signed": operation,
    "com.amazonaws.sns#Open": {
      ...operation,
      traits: { "smithy.api#auth": [] },
    },
  },
};

test("compile lists the operations sent without a signature", () =>
  pipe(
    mixed,
    compile("sns"),
    JSON.parse,
    expect({
      version: "2010-03-31",
      unsigned: ["Open"],
      operations: { Signed: [{}, {}], Open: [{}, {}] },
    }),
  ));

const restJson = {
  shapes: {
    "com.amazonaws.account#Account": {
      type: "service",
      version: "2021-02-01",
      traits: { "aws.protocols#restJson1": {} },
    },
    "com.amazonaws.account#Get": {
      ...operation,
      input: { target: "com.amazonaws.account#Input" },
      traits: { "smithy.api#http": { method: "POST", uri: "/get" } },
    },
    "com.amazonaws.account#Input": {
      type: "structure",
      members: {
        Token: { target: "smithy.api#String" },
        Date: { target: "smithy.api#Timestamp" },
        IsoDate: { target: "com.amazonaws.account#IsoDate" },
      },
    },
    "com.amazonaws.account#IsoDate": {
      type: "timestamp",
      traits: { "smithy.api#timestampFormat": "date-time" },
    },
  },
};

test("compile adds the path and the formats of dates of REST-JSON", () =>
  pipe(
    restJson,
    compile("account"),
    JSON.parse,
    expect({
      version: "2021-02-01",
      operations: { Get: [{ Token: 0, Date: 3, IsoDate: 5 }, {}, "/get"] },
    }),
  ));
