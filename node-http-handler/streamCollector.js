import { callProp, pipe } from "riocuru";

const toChunks = (stream) => Array.fromAsync(stream);

// The bytes of a stream of Node.js or of the platform
export const streamCollector = pipe(
  toChunks,
  (chunks) => new Blob(chunks),
  callProp("bytes"),
);
