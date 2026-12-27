import { readFile } from "node:fs/promises";
import { tryCatch } from "riocuru";
import { fail } from "./fail.js";

// The file which ECS and EKS write, and renew
export const readToken = tryCatch(
  (file) => readFile(file, "utf8"),
  fail(({ message }) => `The file of the token cannot be read: ${message}`),
);
