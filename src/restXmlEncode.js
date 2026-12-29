import {
  all,
  assign,
  callProp,
  eq,
  filter,
  filterOut,
  flatMap,
  get,
  isPlainObject,
  map,
  not,
  pipe,
  prepend,
  switchCase,
  when,
} from "riocuru";
import {
  binary,
  expectedDate,
  expectedList,
  expectedValue,
  field,
  isDate,
  missing,
  timestamp,
} from "./query.js";

// The values of the REST-XML protocol, as text and as XML. See README.md for the shapes.

const joinPath = (path) =>
  pipe(
    String,
    when(() => path, prepend(path + ".")),
  );

// The fields of { shape, value } which have a value: { name, type, value, path }
const presentFields = ({ shape, value, path = "" }) =>
  pipe(
    shape,
    Object.entries,
    map(field),
    filterOut(({ key }) => missing(value[key])),
    map(
      all({
        name: get("name"),
        type: get("type"),
        value: ({ key }) => value[key],
        path: ({ key }) => joinPath(path)(key),
      }),
    ),
  );

const httpDate = (path) =>
  switchCase(isDate, callProp("toUTCString"), expectedDate(path));

const isType = (type) => eq(get("type"), type);

const isListType = pipe(get("type"), Array.isArray);

const convert =
  (toConverter) =>
  ({ value, path }) =>
    toConverter(path)(value);

const listText = (path) =>
  switchCase(Array.isArray, callProp("join", ", "), expectedList(path));

export const toText = switchCase(
  isListType,
  convert(listText),
  isType(4),
  convert(binary),
  isType(5),
  convert(timestamp),
  isType(6),
  convert(httpDate),
  pipe(get("value"), String),
);

const queryValues = ({ name, type, value, path }) =>
  switchCase(
    () => Array.isArray(type),
    pipe(
      () => value,
      switchCase(
        Array.isArray,
        map((item) => [name, toText({ type: type[0], value: item, path })]),
        expectedList(path),
      ),
    ),
    () => [[name, toText({ type, value, path })]],
  )();

// [[name, text]], for the headers
export const toPairs = ({ shape = {}, input }) =>
  pipe({ shape, value: input }, presentFields, map(all([get("name"), toText])));

// [[name, text]], for the query string: lists repeat their key
export const toQueryPairs = ({ shape = {}, input }) =>
  pipe({ shape, value: input }, presentFields, flatMap(queryValues));

const entities = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "\r": "&#xD;",
  "\n": "&#xA;",
  "\u0085": "&#x85;",
  "\u2028": "&#x2028;",
};

const escape = callProp("replace", /[&<>"\r\n\u0085\u2028]/g, (character) =>
  pipe(entities, get([character])),
);

const toEscapedText = pipe(toText, escape);

const XSI = 'xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"';

const isAttribute = pipe(get("name"), callProp("startsWith", "@"));

// The only attribute of S3 is xsi:type.
const toAttribute = pipe(
  all({ name: get("name"), text: toEscapedText }),
  ({ name, text }) => ` ${XSI} ${name.slice(1)}="${text}"`,
);

const joinText = callProp("join", "");

const element = ({ name, attributes = "", content }) =>
  `<${name}${attributes}>${content}</${name}>`;

const toStructure = pipe(
  all({
    name: get("name"),
    attributes: get("attributes", ""),
    fields: pipe(
      all({ shape: get("type"), value: get("value"), path: get("path") }),
      presentFields,
    ),
  }),
  all({
    name: get("name"),
    attributes: ({ attributes, fields }) =>
      pipe(
        fields,
        filter(isAttribute),
        map((item) => toAttribute(item)),
        joinText,
        prepend(attributes),
      ),
    content: pipe(
      get("fields"),
      filterOut(isAttribute),
      map((item) => toXml(item)),
      joinText,
    ),
  }),
  element,
);

const toItems = ({ name, type: [type], value, path }) =>
  pipe(
    value,
    map((...[item, index]) =>
      toXml({ name, type, value: item, path: joinPath(path)(index + 1) }),
    ),
    joinText,
  );

// Without the name of its elements, a list has no parent element.
const toList = switchCase(
  pipe(get("value"), not(Array.isArray)),
  convert(expectedList),
  get("type.1"),
  pipe(
    all({
      name: get("name"),
      content: pipe(assign({ name: get("type.1") }), toItems),
    }),
    element,
  ),
  toItems,
);

// { name, type, value, path, attributes } => XML
export const toXml = switchCase(
  pipe(get("value"), missing),
  convert(expectedValue),
  pipe(get("type"), isPlainObject),
  toStructure,
  isListType,
  toList,
  pipe(all({ name: get("name"), content: toEscapedText }), element),
);
