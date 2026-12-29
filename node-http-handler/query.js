import {
  callProp,
  first,
  sortBy,
  flatMap,
  get,
  isEmpty,
  isIn,
  map,
  pipe,
  prepend,
  switchCase,
  unless,
  join,
  replace,
} from "riocuru";

const ESCAPED = {
  "!": "%21",
  "'": "%27",
  "(": "%28",
  ")": "%29",
  "*": "%2A",
};

const escape = pipe(
  encodeURIComponent,
  replace(/[!'()*]/g, (character) => pipe(ESCAPED, get([character]))),
);

const toParameter = (key) => (value) => escape(key) + "=" + escape(value);

const toParameters = switchCase(
  pipe(get(1), isIn([null, undefined])),
  ([key]) => [escape(key)],
  ([key, value]) => pipe([value], callProp("flat"), map(toParameter(key))),
);

// { path, query } => /path?name=value
const queryString = pipe(
  get("query", {}),
  Object.entries,
  sortBy(first),
  flatMap(toParameters),
  join("&"),
  unless(isEmpty, prepend("?")),
);

export const pathOf = (request) =>
  pipe(request, queryString, prepend(request.path));
