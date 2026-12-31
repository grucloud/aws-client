import { spawn } from "node:child_process";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
import {
  all,
  eq,
  filterOut,
  first,
  get,
  gt,
  identity,
  isFunction,
  isIn,
  last,
  map,
  objOf,
  partition,
  pipe,
  reject,
  set,
  switchCase,
  tap,
  tryCatch,
  values,
  join,
} from "riocuru";
import { run } from "./schema.js";

const registry = "https://registry.npmjs.org/";

const failed = (what) => (code) =>
  reject(new Error(`${what} failed with code ${code}`));

const start = ({ args, stdout }) =>
  spawn("npm", args, { stdio: ["inherit", stdout, "inherit"] });

const waitForClose = (child) => once(child, "close");

const npmPublish =
  (options) =>
  ({ name }) =>
    pipe(
      {
        args: [
          "publish",
          "--workspace",
          name,
          "--access",
          "public",
          ...options,
        ],
        stdout: "inherit",
      },
      start,
      waitForClose,
      first,
      switchCase(eq(0), undefined, failed(`npm publish of ${name}`)),
    );

// [{ name, version }], in the order of the workspaces: a package comes after its dependencies.
export const listPackages = pipe(
  () => ({
    args: ["pkg", "get", "name", "version", "--workspaces", "--json"],
    stdout: "pipe",
  }),
  start,
  get("stdout"),
  Array.fromAsync,
  join(""),
  JSON.parse,
  values,
);

const toUrl = ({ name, version }) =>
  `${registry}${name.replace("/", "%2f")}/${version}`;

const isPublished = (npmPackage) =>
  pipe(
    npmPackage,
    toUrl,
    (url) => fetch(url, { signal: AbortSignal.timeout(30000) }),
    get("status"),
    switchCase(
      eq(200),
      true,
      eq(404),
      false,
      failed(`npm registry request for ${npmPackage.name}`),
    ),
  );

const logPublished = tap(({ name, version }) =>
  console.log(`${name}@${version} is already published`),
);

const backoff = ({ baseDelay, count, maxAttempts, npmPackage, wait }) =>
  pipe(
    count,
    (current) => baseDelay * 2 ** (current - 1),
    tap((ms) =>
      console.log(
        `${npmPackage.name}@${npmPackage.version} failed (attempt ${count}/${maxAttempts}), retrying in ${ms}ms`,
      ),
    ),
    wait,
  );

const retry = (state) =>
  pipe(
    state,
    get("npmPackage"),
    tryCatch(state.publish, (error) =>
      pipe(
        state,
        switchCase(
          // npm may have accepted the version before the client reported failure.
          pipe(get("npmPackage"), isPublished),
          pipe(get("npmPackage"), logPublished),
          pipe(get("count"), gt(state.maxAttempts)),
          pipe(tap(backoff), set("count", state.count + 1), retry),
          () => reject(error),
        ),
      ),
    ),
  );

const defaults = { maxAttempts: 5, baseDelay: 2000, wait: delay, count: 1 };

const toOptions = pipe(
  switchCase(isFunction, objOf("publish"), identity),
  (options) => ({ ...defaults, ...options }),
);

const checkStatus = map.pool(
  16,
  pipe(
    all({ npmPackage: identity, published: isPublished }),
    tap.if(get("published"), pipe(get("npmPackage"), logPublished)),
  ),
);

// The other packages depend on these ones: npm must have them first.
const isShared = pipe(
  get("npmPackage.name"),
  isIn([
    "@grucloud/aws-client-core",
    "@grucloud/aws-client-types",
    "@grucloud/node-config-provider",
  ]),
);

const publishPending = ({ options, concurrency }) =>
  map.pool(
    concurrency,
    pipe(
      get("npmPackage"),
      tap(pipe((npmPackage) => ({ ...toOptions(options), npmPackage }), retry)),
    ),
  );

// Skips the versions which npm already has: the same release can run again after a failure.
export const publishPackages = (options) =>
  pipe(
    checkStatus,
    filterOut(get("published")),
    partition(isShared),
    all.series({
      shared: pipe(first, publishPending({ options, concurrency: 1 })),
      others: pipe(last, publishPending({ options, concurrency: 8 })),
    }),
    ({ shared, others }) => [...shared, ...others],
  );

const publishAll = (options) =>
  pipe({}, listPackages, publishPackages(npmPublish(options)));

run({ main: import.meta.main, command: publishAll });
