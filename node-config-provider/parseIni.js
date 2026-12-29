import {
  pipe,
  get,
  and,
  eq,
  reduce,
  switchCase,
  first,
  isIn,
  append,
  omit,
  all,
  assign,
  when,
  prepend,
  match,
  split,
  trim,
} from "riocuru";

const types = ["profile", "sso-session", "services"];

// [profile dev] is profile.dev. [my dev] is a profile of the credentials file, as for the
// aws CLI, although the AWS SDK ignores it.
const typedSection = switchCase(
  pipe(get(1), isIn(types)),
  ([, type, , name]) => type + "." + name,
  get("input"),
);

export const sectionName = (header) =>
  pipe(
    header,
    match(/^([\w-]+)\s(["'])?([\w\-@+.%:/]+)\2$/),
    switchCase(Boolean, typedSection, header),
  );

// The header or the setting of a line, both null for the other ones
export const readText = pipe(
  split(/(?:^|\s)[;#]/),
  first,
  trim,
  all({
    header: match(/^\[(.*)\]$/),
    setting: match(/^([^=]+?)\s*=\s*(.*)$/),
  }),
);

const openSection =
  ({ settings }) =>
  ({ header }) => ({ settings, section: sectionName(header[1]) });

const openGroup =
  (state) =>
  ({ setting }) => ({ ...state, group: setting[1] });

const addSetting =
  (state) =>
  ({ setting: [, name, value] }) =>
    pipe(
      state,
      assign({
        settings: pipe(
          get("settings"),
          append([
            {
              section: state.section,
              value,
              name: pipe(
                name,
                when(() => state.group, prepend(state.group + ".")),
              ),
            },
          ]),
        ),
      }),
    );

// The indented lines after "s3 =" are a group: s3.<name>
const groupOf = ({ state, line }) =>
  pipe(
    state,
    when(() => /^\S/.test(line), omit(["group"])),
  );

const readLine = (state, line) =>
  pipe(
    line,
    readText,
    switchCase(
      get("header"),
      openSection(state),
      and(() => state.section, get("setting"), eq(get("setting.2"), "")),
      openGroup(state),
      and(() => state.section, get("setting")),
      addSetting(groupOf({ state, line })),
      () => state,
    ),
  );

// The settings of a file: { section, name, value }
export const parseIni = pipe(
  split(/\r?\n/),
  reduce(readLine, { settings: [] }),
  get("settings"),
);
