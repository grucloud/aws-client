import { client, endpointFor } from "@grucloud/aws-client-core";
import { and, assign, eq, get, not, pipe, when } from "riocuru";
import { model } from "./operations.js";
export * from "./operations.js";

const searchUrl = pipe(
  endpointFor({ service: "search-dynamodb", isGovFips: true }),
  (endpoint) => new URL(endpoint),
);

// The search of vectors has its own endpoint in each region.
const adapter = () => () =>
  when(
    and(eq(get("action"), "SearchVectors"), not(get("isEndpoint"))),
    assign({ url: searchUrl }),
  );

export const dynamodb = client({
  service: "dynamodb",
  model,
  adapter,
  isGovFips: true,
});
