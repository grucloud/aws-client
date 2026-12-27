import {
  and,
  assign,
  forEach,
  get,
  isEmpty,
  isObject,
  lt,
  map,
  omit,
  pipe,
  size,
  switchCase,
  tap,
  values,
  when,
} from "riocuru";

const identify = (value) => ({ value, key: JSON.stringify(value) });

// Count children once per distinct parent. Sharing the parent already shares its children.
const count = (seen) =>
  when(
    isObject,
    pipe(
      identify,
      switchCase(
        ({ key }) => seen.has(key),
        ({ key }) => seen.set(key, true),
        pipe(
          tap(({ key }) => seen.set(key, false)),
          get("value"),
          values,
          forEach((child) => count(seen)(child)),
        ),
      ),
    ),
  );

const pack = (state) =>
  when(
    isObject,
    pipe(
      identify,
      switchCase(
        ({ key }) => state.refs.has(key),
        ({ key }) => state.refs.get(key),
        pipe(
          assign({
            packed: pipe(
              get("value"),
              map((child) => pack(state)(child)),
            ),
          }),
          switchCase(
            // Tiny shapes such as [0] are cheaper inline.
            and(
              ({ key }) => state.seen.get(key),
              pipe(get("packed"), JSON.stringify, size, lt(16)),
            ),
            ({ key, packed }) =>
              pipe(
                packed,
                (shape) => -state.shapes.push(shape),
                tap((ref) => state.refs.set(key, ref)),
              ),
            get("packed"),
          ),
        ),
      ),
    ),
  );

const packOperations = ({
  operations,
  seen = new Map(),
  refs = new Map(),
  shapes = [],
}) =>
  pipe(
    operations,
    tap(count(seen)),
    pack({ seen, refs, shapes }),
    (operations) => ({ operations, shapes }),
  );

export const compact = pipe(
  (model) => ({ ...model, ...packOperations(model) }),
  when(pipe(get("shapes"), isEmpty), omit(["shapes"])),
);
