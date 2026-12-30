import test from "node:test";
import * as sdk from "@aws-sdk/client-codeartifact";
import { codeartifact } from "@grucloud/aws-client-codeartifact";
import * as v3 from "@grucloud/aws-client-codeartifact/v3";
import * as bindings from "../operations.js";
import { byName, toModel } from "../../../test/model.js";
import {
  compareEmpty,
  compareOperations,
  compareRegions,
} from "../../../test/sdkRestJson.js";
import { compareErrors } from "../../../test/sdk.js";
import { asClient, compareExceptions } from "../../../test/v3.js";

const model = toModel(bindings);

const options = {
  client: byName(bindings)(codeartifact),
  sdk,
  name: "CodeartifactClient",
  model,
};

test("CodeArtifact sends and decodes every operation as the AWS SDK does", () =>
  compareOperations(options));

test("CodeArtifact uses the endpoints of the AWS SDK in every partition", () =>
  compareRegions({ ...options, action: "ListDomains" }));

test("CodeArtifact gives the errors of the AWS SDK for every code", () =>
  compareErrors({ ...options, action: "ListDomains", format: "json" }));

const v3Options = {
  ...options,
  v3,
  client: asClient({ v3, name: options.name }),
};

test("CodeArtifact v3 sends and decodes every operation as the AWS SDK does", () =>
  compareOperations(v3Options));

test("CodeArtifact v3 sends every operation without its optional fields", () =>
  compareEmpty(v3Options));

test("CodeArtifact v3 has the exceptions of the AWS SDK", () =>
  compareExceptions(v3Options));

test("CodeArtifact v3 gives the errors of the AWS SDK for every code", () =>
  compareErrors({ ...v3Options, action: "ListDomains", format: "json" }));
