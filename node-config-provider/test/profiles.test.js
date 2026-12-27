import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { applyTo, pipe, tap } from "riocuru";
import {
  findProfile,
  loadFiles,
} from "@grucloud/node-config-provider/profiles.js";

const PREFIX = join(tmpdir(), "profiles-");

const equal = (expected) => (actual) => assert.deepEqual(actual, expected);

const fileIn = (name) => (directory) => join(directory, name);

const writeText = (text) => (file) => writeFile(file, text);

test("a profile of the credentials file may have a space in its name", (t) =>
  pipe(
    PREFIX,
    mkdtemp,
    tap((directory) => t.after(() => rm(directory, { recursive: true }))),
    fileIn("credentials"),
    tap(writeText("[my dev]\naws_access_key_id = KEY\n")),
    (filepath) => ({ filepath, configFilepath: "/dev/null" }),
    loadFiles,
    findProfile,
    applyTo("my dev"),
    equal({ aws_access_key_id: "KEY" }),
  ));
