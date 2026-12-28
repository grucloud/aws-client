import "../../../test/fakeAwsEnv.js";
import { describe, test } from "node:test";
import { all, callProp, forEach, get, isEmpty, pipe, unless } from "riocuru";
import * as sdk from "@aws-sdk/client-cloudfront";
import * as v3 from "@grucloud/aws-client-cloudfront/v3";
import { compareClients } from "../../../test/compareClients.js";
import { expect } from "../../../test/mock.js";

// The code of a function is bytes, unlike the objects of S3, which are streams.

const describeResult = pipe(
  get("FunctionCode"),
  unless(
    isEmpty,
    all({
      text: callProp("transformToString"),
      base64: callProp("transformToString", "base64"),
      isBytes: (code) => code instanceof Uint8Array,
    }),
  ),
);

const compare = compareClients({
  v3,
  sdk,
  name: "CloudFrontClient",
  describeRequest: get("path"),
  describeResult,
});

const CODES = {
  "with a code": ["été", { text: "été", base64: "w6l0w6k=", isBytes: true }],
  "without a code": ["", undefined],
};

describe("CloudFront gives a function as the AWS SDK does,", () =>
  pipe(
    CODES,
    Object.entries,
    forEach(([name, [body, expected]]) =>
      test(name, () =>
        pipe(
          { action: "GetFunction", input: { Name: "one" }, answer: { body } },
          compare,
          get("result"),
          expect(expected),
        ),
      ),
    ),
  ));
