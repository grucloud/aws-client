import { readFile } from "node:fs/promises";
import { tryCatch } from "riocuru";
import { failLast } from "./fail.js";

// The file which ECS and EKS write, and renew
export const readToken = tryCatch(
  (file) => readFile(file, "utf8"),
  failLast(({ message }) => `The file of the token cannot be read: ${message}`),
);
