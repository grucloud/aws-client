import { pipe, tap, tryCatch, callProp } from "riocuru";
import { generate } from "./schema.js";

const fail = pipe(
  tap((err) => console.error(err.message, err.cause?.message ?? "")),
  () => (process.exitCode = 1),
);

pipe(process.argv, callProp("slice", 2), tryCatch(generate, fail));
