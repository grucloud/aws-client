import test from "node:test";
import * as sdk from "@aws-sdk/client-account";
import { account } from "@grucloud/aws-client-account";
import model from "../account.json" with { type: "json" };
import { compareOperations, compareRegions } from "../../../test/sdk.js";

const options = { client: account, sdk, name: "AccountClient" };

test("Account sends and decodes every operation as the AWS SDK does", () =>
  compareOperations({ ...options, model }));

test("Account uses the endpoints of the AWS SDK in every partition", () =>
  compareRegions({ ...options, action: "ListRegions", path: "/listRegions" }));
