import { hash } from "node:crypto";
import { writeFile } from "node:fs/promises";
import {
  pipe,
  assign,
  get,
  switchCase,
  map,
  filter,
  and,
  not,
  pluck,
  isEmpty,
  reject,
  callProp,
  tap,
  some,
} from "riocuru";
import { clients, readText, select, invalid, validate, run } from "./schema.js";

const notice = new URL("../NOTICE", import.meta.url);

const source = ({ service }) =>
  pipe(
    service,
    (name) => new URL(name + "/package.json", clients),
    readText("utf8"),
    JSON.parse,
    get("awsApiVersion"),
    switchCase(
      (version) => /^\d{4}-\d{2}-\d{2}$/.test(version),
      (version) =>
        `https://raw.githubusercontent.com/aws/api-models-aws/main/models/${service}/service/${version}/${service}-${version}.json`,
      () => reject(new Error("Invalid awsApiVersion for " + service)),
    ),
  );

const download = ({ url }) =>
  pipe(
    url,
    (address) => fetch(address, { signal: AbortSignal.timeout(30000) }),
    switchCase(get("ok"), callProp("text"), (response) =>
      reject(new Error(url + " returned HTTP " + response.status)),
    ),
  );

export const fetchModel = pipe(
  assign({ url: source }),
  assign({ raw: download }),
  tap(({ service, raw }) => pipe(raw, JSON.parse, validate(service))),
);

const saveSource = ({ service, raw }) =>
  writeFile(new URL(`${service}/smithy.json`, clients), raw);

const saveText = (file) => (text) => writeFile(file, text);

const entry = ({ url, raw }) =>
  url + "\nSource SHA-256: " + hash("sha256", raw);

const pattern = ({ url }) =>
  new RegExp(url.replaceAll(".", "\\.") + "\nSource SHA-256: [a-f0-9]{64}");

const changed = (text) =>
  and(
    ({ match }) => match.test(text),
    not(({ record }) => text.includes(record)),
  );

export const noticeChanges = (results) => (text) =>
  pipe(
    results,
    map(assign({ record: entry, match: pattern })),
    filter(changed(text)),
    (updates) => ({
      contents: updates.reduce(
        (contents, { match, record }) => contents.replace(match, record),
        text,
      ),
      services: pipe(updates, pluck("service")),
    }),
  );

const report = switchCase(
  isEmpty,
  () => console.log("No schemas updated."),
  (services) => console.log("Updated schemas: " + services.join(", ")),
);

const updateNotice = (results) =>
  pipe(
    notice,
    readText("utf8"),
    noticeChanges(results),
    tap(pipe(get("contents"), saveText(notice))),
    get("services"),
    report,
  );

export const downloadModels = pipe(
  select,
  switchCase(
    some(get("path")),
    invalid,
    pipe(map(fetchModel), tap(map(saveSource)), updateNotice),
  ),
);

run({ main: import.meta.main, command: downloadModels });
