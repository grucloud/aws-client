import assert from "node:assert/strict";
import test from "node:test";
import { noop, pipe, tap } from "riocuru";
import { configureTrust } from "../trust.js";

const name = "@grucloud/aws-client-test";
const packages = [{ name }];
const success = { status: 0 };
const empty = {
  status: 0,
  stdout: `No trust configurations found for package (${name})\n`,
};
const interactiveEmpty = {
  status: 0,
  stdout: "Authenticate your account\r\n" + empty.stdout,
};
const existing = {
  status: 0,
  stdout:
    "\ntype: github\nrepository: grucloud/aws-client\nfile: publish.yml\n",
};
const otp = { status: 1, stderr: "npm error code EOTP" };
const conflict = { status: 1, stderr: "npm error code E409" };

const record = ({ calls, responses, mode }) =>
  pipe(
    tap((args) => {
      calls.push([mode, ...args]);
    }),
    () => responses.shift(),
  );

const run = ({
  responses,
  calls = [],
  terminal = true,
  dryRun = false,
  targets = packages,
}) =>
  pipe(
    targets,
    configureTrust({
      execute: record({ calls, responses, mode: "capture" }),
      interactive: record({ calls, responses, mode: "terminal" }),
      terminal,
      dryRun,
      wait: noop,
    }),
    () => calls,
  );

const registry = "--registry=https://registry.npmjs.org/";
const lookup = ["trust", "list", name, "--no-color", "--no-json", registry];
const create = [
  "trust",
  "github",
  name,
  "--repo",
  "grucloud/aws-client",
  "--file",
  "publish.yml",
  "--allow-publish",
  "--yes",
  registry,
];
const listCall = ["capture", ...lookup];
const createCall = ["capture", ...create];

const check = (expected) => (calls) => assert.deepEqual(calls, expected);

test("skips existing trust and configures the next package in order", () =>
  pipe(
    {
      responses: [existing, empty, success],
      targets: [{ name: "@grucloud/old" }, ...packages],
    },
    run,
    check([
      [
        "capture",
        "trust",
        "list",
        "@grucloud/old",
        "--no-color",
        "--no-json",
        registry,
      ],
      listCall,
      createCall,
    ]),
  ));

test("dry run only lists missing trust", () =>
  pipe({ responses: [empty], dryRun: true }, run, check([listCall])));

test("EOTP uses the interactive trust record without another lookup", () =>
  pipe(
    {
      responses: [
        otp,
        {
          status: 0,
          stdout:
            "Press ENTER to open in the browser...\r\n\r\ntype: github\r\nfile: publish.yml\r\npermissions: publish, stage publish\r\n",
        },
      ],
    },
    run,
    check([listCall, ["terminal", ...lookup]]),
  ));

test("EOTP during creation retries the write interactively only once", () =>
  pipe(
    { responses: [empty, otp, success] },
    run,
    check([listCall, createCall, ["terminal", ...create]]),
  ));

test("a conflict requires a fresh lookup confirming trust", () =>
  pipe(
    { responses: [empty, conflict, existing] },
    run,
    check([listCall, createCall, listCall]),
  ));

const fails = ({ pattern, ...options }) =>
  assert.rejects(run(options), pattern);

test("fails closed on an unconfirmed conflict", () =>
  fails({ responses: [empty, conflict, empty], pattern: /Unconfirmed/ }));

test("reports EOTP without a terminal", () =>
  fails({
    responses: [otp],
    terminal: false,
    pattern: /interactive terminal/,
  }));

test("an authenticated empty lookup proceeds to creation without a second read", () =>
  pipe(
    {
      responses: [otp, interactiveEmpty, success],
    },
    run,
    check([listCall, ["terminal", ...lookup], createCall]),
  ));

test("an interactive prompt without a trust result cannot authorize a write", () =>
  fails({
    responses: [otp, { status: 0, stdout: "Press ENTER" }],
    pattern: /Unexpected/,
  }));

test("stops on a failed authentication", () =>
  fails({ responses: [otp, { status: 1 }], pattern: /npm trust failed/ }));

test("does not create on permission errors", () =>
  fails({
    responses: [{ status: 1, stderr: "npm error code E403" }],
    pattern: /E403/,
  }));

test("does not create on unexpected output", () =>
  fails({ responses: [success], pattern: /Unexpected/ }));

test("reports errors creating trust", () =>
  fails({
    responses: [empty, { status: 1, stderr: "npm error code E403" }],
    pattern: /E403/,
  }));
