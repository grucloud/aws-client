import { hash } from "node:crypto";
import { client } from "@grucloud/aws-client-core";
import { and, assign, get, not, pipe, when } from "riocuru";
import { model } from "./operations.js";
export * from "./operations.js";

const addTreeHash = when(
  and(get("body"), not(get(["headers", "x-amz-sha256-tree-hash"]))),
  assign({
    headers: ({ headers, body }) => ({
      ...headers,
      "x-amz-sha256-tree-hash": hash("sha256", body, "hex"),
    }),
  }),
);

const withTreeHash =
  (compose = pipe) =>
  (...steps) =>
    pipe(addTreeHash, compose(...steps));

const adapter = () => () =>
  assign({
    extraHeaders: () => ({ "x-amz-glacier-version": "2012-06-01" }),
    input: ({ input }) => ({ accountId: "-", ...input }),
    composeRequest: pipe(get("composeRequest"), withTreeHash),
  });

export const glacier = client({
  service: "glacier",
  model,
  adapter,
  isGovFips: true,
});
