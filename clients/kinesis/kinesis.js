import { client } from "@grucloud/aws-client-core";
import { evolve, get, includes, pipe, when } from "riocuru";
import { model } from "./operations.js";
export * from "./operations.js";

const isQueue = pipe(get("action"), includes("Queue"));

const adapter = () => () =>
  when(
    isQueue,
    evolve({
      url: (url) =>
        new URL(url.href.replace("://kinesis", "://kinesis-queues")),
    }),
  );

export const kinesis = client({
  service: "kinesis",
  model,
  adapter,
  isGovFips: true,
});
