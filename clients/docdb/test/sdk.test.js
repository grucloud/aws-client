import test from "node:test";
import * as sdk from "@aws-sdk/client-docdb";
import { docdb } from "@grucloud/aws-client-docdb";
import * as v3 from "@grucloud/aws-client-docdb/v3";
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

const model = toModel(bindings);

const options = { client: byName(bindings)(docdb), sdk, name: "DocDBClient" };

test("DocDB sends and decodes every operation as the AWS SDK does", () =>
  compareOperations({ ...options, model }));

test("DocDB uses the endpoints of the AWS SDK in every partition", () =>
  compareRegions({ ...options, action: "DescribeCertificates" }));

test("DocDB gives the errors of the AWS SDK for every code", () =>
  compareErrors({ ...options, model, action: "DescribeCertificates" }));

const v3Options = {
  ...options,
  v3,
  client: asClient({ v3, name: options.name }),
};

test("DocDB v3 sends and decodes every operation as the AWS SDK does", () =>
  compareOperations({ ...v3Options, model }));

test("DocDB v3 has the exceptions of the AWS SDK", () =>
  compareExceptions(v3Options));

test("DocDB v3 fills the same missing fields as the AWS SDK", () =>
  compareDefaults({ ...v3Options, model }));

test("DocDB v3 gives the errors of the AWS SDK for every code", () =>
  compareErrors({ ...v3Options, model, action: "DescribeCertificates" }));
