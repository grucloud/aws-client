import {
  all,
  and,
  assign,
  callProp,
  eq,
  filterOut,
  flatMap,
  get,
  includes,
  isEmpty,
  map,
  not,
  or,
  pipe,
  prepend,
  reject,
  switchCase,
  unless,
  when,
} from "riocuru";
import * as json from "./json.js";
import { readEventStream } from "./eventStream.js";
import { metadataOf } from "./metadata.js";
import { field, missing, toBytes } from "./query.js";
import { toPairs, toText } from "./restXmlEncode.js";
import { fromHeaders } from "./restXmlDecode.js";
import { isDots } from "./restXmlUrl.js";
import { encodeUri } from "./sign.js";
import { joinPath } from "./url.js";

// The REST-JSON protocol, when the fields are also in the path, the query string and
// the headers. See README.md for the format of the operations.

const BLOB = 4;

// Without its name, DeleteFunction would be for another path.
const checkLabel = (name) =>
  when(or(missing, isEmpty, isDots), () =>
    reject(new TypeError(`Expected a value for ${name}`)),
  );

const labelText = (input) => (name) =>
  pipe(
    input,
    get([name]),
    unless(missing, String),
    checkLabel(name),
    encodeUri,
  );

const toPath = ({ operation, input }) =>
  pipe(
    operation,
    get("http.1"),
    // "/functions/{FunctionName}" => ["/functions/", "FunctionName", ""]
    callProp("split", /[{}]/),
    map((...[text, index]) =>
      pipe(
        text,
        when(() => index % 2, labelText(input)),
      ),
    ),
    callProp("join", ""),
  );

// A list repeats its name: tagKeys=a&tagKeys=b
const toItems = ({ label, type, value }) =>
  pipe(
    value,
    switchCase(
      and(() => Array.isArray(type), Array.isArray),
      map((item) => ({ name: label, type: type[0], value: item })),
      (value) => [{ name: label, type, value }],
    ),
  );

const queryPairs = ({ shape, input }) =>
  pipe(
    shape,
    Object.entries,
    map(field),
    map(({ key, name, type }) => ({ label: name, type, value: input[key] })),
    filterOut(pipe(get("value"), missing)),
    flatMap(toItems),
    map(all([get("name"), toText])),
  );

const toQuery = pipe(
  all({ shape: get("operation.input.query", {}), input: get("input") }),
  queryPairs,
  map(([name, value]) => `${name}=${encodeUri(value)}`),
  callProp("join", "&"),
);

const isBlob = eq(get("operation.input.payload.1"), BLOB);

const payloadOf = ({ operation, input }) =>
  pipe(operation, get("input.payload"), ([key]) => input[key]);

const blobBody = pipe(payloadOf, unless(missing, toBytes("the payload")));

const payloadBody = ({ operation, input }) =>
  json.encode({
    shape: operation.input.payload[1],
    input: payloadOf({ operation, input }) ?? {},
  });

const jsonBody = ({ operation, input }) =>
  json.encode({ shape: operation.input.body, input });

const withType = (type) => (toBody) =>
  all({ headers: () => ({ "content-type": type }), body: toBody });

const toContent = switchCase(
  isBlob,
  withType("application/octet-stream")(blobBody),
  get("operation.input.payload"),
  withType("application/json")(payloadBody),
  get("operation.input.body"),
  withType("application/json")(jsonBody),
  () => ({}),
);

const toHeaders = pipe(
  all({ shape: get("operation.input.headers", {}), input: get("input") }),
  toPairs,
  map(([name, value]) => [name.toLowerCase(), value]),
  Object.fromEntries,
);

// The path of GetLayerVersionByArn has a query: /layers?find=LayerVersion
const separatorOf = switchCase(includes("?"), "&", "?");

const withQuery = ({ path, query }) =>
  pipe(query, unless(isEmpty, prepend(separatorOf(path))), prepend(path));

export const toRequest = pipe(
  assign({
    path: toPath,
    query: toQuery,
    content: toContent,
    fields: toHeaders,
  }),
  ({ operation, url, path, query, content, fields }) => ({
    method: operation.http[0],
    url: joinPath({ url, path: withQuery({ path, query }) }),
    headers: { ...content.headers, ...fields },
    body: content.body,
  }),
);

const readBytes = ({ output, response }) =>
  pipe(response, callProp("bytes"), (bytes) => ({
    [output.payload[0]]: bytes,
    $metadata: metadataOf(response),
  }));

const readJson = ({ output, errorShapes, response }) =>
  pipe(response, json.read({ output: output.body ?? {}, errorShapes }));

const readEvents = pipe(
  all([
    ({ output, response }) =>
      readEventStream({ output, response, parse: json.decode }),
    pipe(get("response"), metadataOf),
  ]),
  ([events, $metadata]) => ({ ...events, $metadata }),
);

const readContent = switchCase(
  and(get("response.ok"), get("output.events")),
  readEvents,
  and(get("response.ok"), get("output.payload")),
  readBytes,
  readJson,
);

const statusOf = ({ output, response }) =>
  pipe(
    output,
    get("status"),
    switchCase(
      not(isEmpty),
      (key) => ({ [key]: response.status }),
      () => ({}),
    ),
  );

export const read =
  ({ operation: { output }, errorShapes }) =>
  (response) =>
    pipe(
      { output, errorShapes, response },
      assign({ headers: get("response.headers") }),
      all([readContent, fromHeaders, statusOf]),
      ([content, headers, status]) => ({ ...content, ...headers, ...status }),
    );
