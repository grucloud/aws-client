import test from "node:test";
import * as sdk from "@aws-sdk/client-sns";
import { sns } from "@grucloud/aws-client-sns";
import model from "../sns.json" with { type: "json" };
import { compareOperations, compareRegions } from "../../../test/sdk.js";

const options = { client: sns, sdk, name: "SNSClient" };

test("SNS sends and decodes every operation as the AWS SDK does", () =>
  compareOperations({ ...options, model }));

test("SNS uses the endpoints of the AWS SDK in every partition", () =>
  compareRegions({ ...options, action: "ListTopics" }));
