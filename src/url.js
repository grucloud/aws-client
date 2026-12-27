import {
  append,
  callProp,
  eq,
  get,
  identity,
  pipe,
  switchCase,
  unless,
} from "riocuru";

// The path of an endpoint, before the one of the request: https://proxy.example.com/aws
export const prefixOf = pipe(
  get("pathname"),
  switchCase(eq("/"), "", identity),
);

const addSlash = unless(callProp("endsWith", "/"), append("/"));

// As in the AWS SDK, a prefix which ends with / gives // before the path of an operation.
export const joinPath = ({ url, path }) =>
  pipe(
    url,
    prefixOf,
    switchCase(
      () => path,
      (prefix) => prefix + path,
      addSlash,
    ),
    (path) => new URL(url.origin + path),
  );
