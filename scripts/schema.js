import { hash } from "node:crypto";
import { dirname } from "node:path";
import { glob, readFile, writeFile } from "node:fs/promises";
import {
  pipe,
  objOf,
  assign,
  get,
  and,
  eq,
  not,
  isIn,
  switchCase,
  map,
  reject,
  callProp,
  tap,
} from "riocuru";
import { compile } from "./compile.js";

const clients = new URL("../clients/", import.meta.url);

const discover = pipe(
  () => glob("*/package.json", { cwd: clients }),
  Array.fromAsync,
  map(dirname),
  callProp("sort"),
);

const notice = new URL("../NOTICE", import.meta.url);

const readText = (encoding) => (file) => readFile(file, encoding);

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

const usage = "Usage: npm run schema [-- <service> [model.json]]";
const invalid = () => reject(new Error(usage));

const choose = (services) =>
  pipe(
    ([name = "--all", path, ...extra]) => ({
      name: name.toLowerCase(),
      path,
      extra,
      original: name,
    }),
    switchCase(
      get("extra.length"),
      invalid,
      and(pipe(get("name"), eq("--all")), not(get("path"))),
      () => pipe(services, map(objOf("service"))),
      pipe(get("name"), isIn(services)),
      ({ name, path }) => [{ service: name, path }],
      and(not(get("path")), pipe(get("name"), callProp("endsWith", ".json"))),
      ({ original }) => [{ service: "sns", path: original }],
      invalid,
    ),
  );

export const select = (args) =>
  pipe(args, discover, (services) => choose(services)(args));

const download = ({ url }) =>
  pipe(
    url,
    (address) => fetch(address, { signal: AbortSignal.timeout(30000) }),
    switchCase(get("ok"), callProp("text"), (response) =>
      reject(new Error(url + " returned HTTP " + response.status)),
    ),
  );

const load = switchCase(
  get("path"),
  ({ path }) => readFile(path, "utf8"),
  download,
);

export const build = pipe(
  assign({ url: source }),
  assign({ raw: load }),
  assign({
    data: ({ service, raw }) => pipe(raw, JSON.parse, compile(service)),
  }),
);

const save = ({ service, data }) =>
  writeFile(
    new URL(`../clients/${service}/${service}.json`, import.meta.url),
    data,
  );

const saveText = (file) => (text) => writeFile(file, text);

const updateNotice = (results) =>
  pipe(
    notice,
    readText("utf8"),
    (text) =>
      results.reduce(
        (contents, { url, raw }) =>
          contents.replace(
            new RegExp(
              url.replaceAll(".", "\\.") + "\\nSource SHA-256: [a-f0-9]{64}",
            ),
            url + "\nSource SHA-256: " + hash("sha256", raw),
          ),
        text,
      ),
    saveText(notice),
  );

const persist = pipe(
  tap(map(save)),
  switchCase(get("0.path"), undefined, updateNotice),
);

export const generate = pipe(select, map(build), persist);
