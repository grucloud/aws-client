import "../../test/fakeAwsEnv.js";
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  all,
  assign,
  eq,
  first,
  flatMap,
  forEach,
  get,
  map,
  pipe,
  switchCase,
  tryCatch,
} from "riocuru";
import { createHandler } from "../../test/answer.js";
import { config, withLibrary } from "../../test/mock.js";

// A proxy or a load balancer may answer something else than AWS: the error is the one of the
// parser, and not an exception of the service.

const JSON_BODIES = ["<html>", "{", "  ", "", "{}", "null", "[]", "5"];

const XML_BODIES = [
  "<html>",
  "<a><b></a>",
  "  ",
  "",
  "plain",
  '{"a":1}',
  "<html></html>",
  "<Error/>",
  "<a",
  "<!DOCTYPE html><html><body><p>a<br>b</body></html>",
];

const SERVICES = [
  { id: "lambda", name: "Lambda", action: "ListFunctions" },
  { id: "dynamodb", name: "DynamoDB", action: "ListTables" },
  { id: "account", name: "Account", action: "ListRegions" },
  { id: "ecs", name: "ECS", action: "ListClusters" },
  { id: "sns", name: "SNS", action: "ListTopics", bodies: XML_BODIES },
  { id: "ec2", name: "EC2", action: "DescribeVpcs", bodies: XML_BODIES },
  {
    id: "s3",
    name: "S3",
    action: "ListObjectsV2",
    input: { Bucket: "bucket" },
    bodies: XML_BODIES,
  },
];

const isJson = eq(get("error.name"), "SyntaxError");

const describeError = pipe(
  all({
    name: get("error.name"),
    class: get("error.constructor.name"),
    isService: ({ error, library, name }) =>
      error instanceof library[name + "ServiceException"],
    status: get("error.$metadata.httpStatusCode"),
    response: get("error.$response.statusCode"),
    attempts: get("requests.length"),
    // The parser of XML is not the one of the AWS SDK.
    message: switchCase(isJson, get("error.message"), ""),
  }),
);

const send = tryCatch(
  ({ library, name, action, input = {}, body, statusCode, requests }) =>
    new library[name + "Client"]({
      ...config,
      maxAttempts: 2,
      requestHandler: createHandler({ requests, body, statusCode }),
    }).send(new library[action + "Command"](input)),
  (error, context) => describeError({ ...context, error }),
);

const observe = pipe(assign({ requests: () => [] }), send);

const load = ({ id }) =>
  Promise.all([
    import(`@grucloud/aws-client-${id}/v3`),
    import(`@aws-sdk/client-${id}`),
  ]);

const compare = (context) =>
  pipe(
    context,
    load,
    map(pipe(withLibrary(context), observe)),
    ([actual, expected]) =>
      assert.deepEqual(actual, expected, JSON.stringify(context)),
  );

describe("an answer which cannot be read has the error of the AWS SDK", () =>
  pipe(
    SERVICES,
    forEach(({ bodies = JSON_BODIES, ...service }) =>
      test(service.name, () =>
        pipe(
          [502, 400],
          flatMap((statusCode) =>
            bodies.map((body) => ({ ...service, statusCode, body })),
          ),
          forEach(compare),
        ),
      ),
    ),
  ));

const fail = (body) =>
  pipe(
    assign({ body, library: pipe(load, first), requests: () => [] }),
    tryCatch(
      ({ library, name, action, input = {}, requests, body }) =>
        new library[name + "Client"]({
          ...config,
          requestHandler: createHandler({ requests, body }),
        }).send(new library[action + "Command"](input)),
      get("$response.body"),
    ),
  );

test("the text of the answer is in $response", () =>
  pipe(
    SERVICES,
    map(fail("<a")),
    forEach((text) => assert.equal(text, "<a")),
  ));
