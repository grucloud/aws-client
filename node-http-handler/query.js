import {
  first,
  sortBy,
  flatMap,
  get,
  isEmpty,
  map,
  pipe,
  prepend,
  switchCase,
  unless,
  join,
  replace,
  flatten,
  isNil,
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

const toParameter = (key) => pipe(escape, prepend(`${escape(key)}=`));

const toParameters = switchCase(
  pipe(get(1), isNil),
  ([key]) => [escape(key)],
  ([key, value]) => pipe([value], flatten, map(toParameter(key))),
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
