import test from "node:test";
import * as sdk from "@aws-sdk/client-sts";
import { sts } from "@grucloud/aws-client-sts";
import model from "../sts.json" with { type: "json" };
import { compareOperations, compareRegions } from "../../../test/sdk.js";

const options = { client: sts, sdk, name: "STSClient" };

test("STS sends and decodes every operation as the AWS SDK does", () =>
  compareOperations({ ...options, model }));

test("STS uses the endpoints of the AWS SDK in every partition", () =>
  compareRegions({ ...options, action: "GetCallerIdentity" }));
