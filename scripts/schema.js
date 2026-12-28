import { dirname } from "node:path";
import { glob, readFile } from "node:fs/promises";
import {
  pipe,
  objOf,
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
  tryCatch,
  when,
  find,
  unless,
  first,
} from "riocuru";

export const clients = new URL("../clients/", import.meta.url);

const discover = pipe(
  () => glob("*/package.json", { cwd: clients }),
  Array.fromAsync,
  map(dirname),
  callProp("sort"),
);

export const readText = (encoding) => (file) => readFile(file, encoding);

const usage =
  "Usage: npm run download [-- <service>] or npm run compile [-- <service> [model.json]]";
export const invalid = () => reject(new Error(usage));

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

// "cloudwatch-logs" => cloudwatchLogs, the name of the function
export const toIdentifier = callProp("replace", /-(\w)/g, (...[, letter]) =>
  letter.toUpperCase(),
);

// "cloudwatch-logs" => com.amazonaws.cloudwatchlogs#
const toNamespace = (service) =>
  `com.amazonaws.${service.replaceAll("-", "")}#`;

const isInNamespace = pipe(toNamespace, (namespace) =>
  callProp("startsWith", namespace),
);

const matches = (service) =>
  pipe(
    Object.entries,
    find(
      and(pipe(first, isInNamespace(service)), eq(get("1.type"), "service")),
    ),
  );

export const validate = (service) =>
  pipe(
    get("shapes"),
    unless(matches(service), () =>
      reject(new Error("Service does not match Smithy model: " + service)),
    ),
  );

const fail = pipe(
  tap((err) => console.error(err.message, err.cause?.message ?? "")),
  () => (process.exitCode = 1),
);

export const run = ({ main, command }) =>
  pipe(
    process.argv,
    callProp("slice", 2),
    when(() => main, tryCatch(command, fail)),
  );
