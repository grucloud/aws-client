import { ecs, ListClusters } from "@grucloud/aws-client-ecs";

export const listClusters = (config) =>
  ecs(config)(ListClusters, { maxResults: 10 });
