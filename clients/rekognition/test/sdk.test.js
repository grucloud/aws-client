import test from "node:test";
import { all, callProp, get, pipe, set, when } from "riocuru";
import * as sdk from "@aws-sdk/client-rekognition";
import { rekognition } from "@grucloud/aws-client-rekognition/all";
import * as v3 from "@grucloud/aws-client-rekognition/v3";
import * as bindings from "../operations.js";
import { toModel } from "../../../test/model.js";
import {
  compareErrors,
  compareOperations,
  compareRegions,
} from "../../../test/sdk.js";
import {
  asClient,
  compareDefaults,
  compareExceptions,
} from "../../../test/v3.js";

const model = toModel(bindings);

// Compare the values returned by the lazy JSON methods, not the functions themselves.
const results =
  "HumanLoopActivationOutput.HumanLoopActivationConditionsEvaluationResults";

const normalize = when(
  get(results),
  set(
    results,
    pipe(
      get(results),
      all({
        text: callProp("toString"),
        json: callProp("toJSON"),
        parsed: callProp("deserializeJSON"),
      }),
    ),
  ),
);

const options = {
  client: rekognition,
  sdk,
  name: "RekognitionClient",
  normalize,
};

test("Rekognition sends and decodes every operation as the AWS SDK does", () =>
  compareOperations({ ...options, model }));

test("Rekognition uses the endpoints of the AWS SDK in every partition", () =>
  compareRegions({ ...options, action: "ListCollections", isJson: true }));

test("Rekognition gives the errors of the AWS SDK for every code", () =>
  compareErrors({
    ...options,
    model,
    action: "ListCollections",
    format: "json",
  }));

const v3Options = {
  ...options,
  v3,
  client: asClient({ v3, name: options.name }),
};

test("Rekognition v3 sends and decodes every operation as the AWS SDK does", () =>
  compareOperations({ ...v3Options, model }));

test("Rekognition v3 has the exceptions of the AWS SDK", () =>
  compareExceptions(v3Options));

test("Rekognition v3 fills the same missing fields as the AWS SDK", () =>
  compareDefaults({ ...v3Options, model }));

test("Rekognition v3 gives the errors of the AWS SDK for every code", () =>
  compareErrors({
    ...v3Options,
    model,
    action: "ListCollections",
    format: "json",
  }));
