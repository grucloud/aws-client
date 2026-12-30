import test from "node:test";
import { omit, pipe } from "riocuru";
import * as sdk from "@aws-sdk/client-eventbridge";
import { eventbridge } from "@grucloud/aws-client-eventbridge";
import * as v3 from "@grucloud/aws-client-eventbridge/v3";
import * as bindings from "../operations.js";
import { byName, toModel } from "../../../test/model.js";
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

const baseModel = toModel(bindings);

const [putEventsInput, putEventsOutput] = baseModel.operations.PutEvents;

// PutEvents with EndpointId uses EventBridge global endpoints (SigV4a).
const model = {
  ...baseModel,
  operations: {
    ...baseModel.operations,
    PutEvents: [pipe(putEventsInput, omit(["EndpointId"])), putEventsOutput],
  },
};

const options = {
  client: byName(bindings)(eventbridge),
  sdk,
  name: "EventBridgeClient",
};

test("EventBridge sends and decodes every operation as the AWS SDK does", () =>
  compareOperations({ ...options, model }));

test("EventBridge uses the endpoints of the AWS SDK in every partition", () =>
  compareRegions({ ...options, action: "ListApiDestinations", isJson: true }));

test("EventBridge gives the errors of the AWS SDK for every code", () =>
  compareErrors({
    ...options,
    model,
    action: "ListApiDestinations",
    format: "json",
  }));

const v3Options = {
  ...options,
  v3,
  client: asClient({ v3, name: options.name }),
};

test("EventBridge v3 sends and decodes every operation as the AWS SDK does", () =>
  compareOperations({ ...v3Options, model }));

test("EventBridge v3 has the exceptions of the AWS SDK", () =>
  compareExceptions(v3Options));

test("EventBridge v3 fills the same missing fields as the AWS SDK", () =>
  compareDefaults({ ...v3Options, model }));

test("EventBridge v3 gives the errors of the AWS SDK for every code", () =>
  compareErrors({
    ...v3Options,
    model,
    action: "ListApiDestinations",
    format: "json",
  }));
