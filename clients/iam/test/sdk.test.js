import test from "node:test";
import * as sdk from "@aws-sdk/client-iam";
import { iam } from "@grucloud/aws-client-iam";
import model from "../iam.json" with { type: "json" };
import { compareOperations, compareRegions } from "../../../test/sdk.js";

const options = { client: iam, sdk, name: "IAMClient" };

test("IAM sends and decodes every operation as the AWS SDK does", () =>
  compareOperations({ ...options, model }));

test("IAM uses the endpoints of the AWS SDK in every partition", () =>
  compareRegions({ ...options, action: "ListUsers" }));
