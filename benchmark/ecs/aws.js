import { ECSClient, ListClustersCommand } from "@aws-sdk/client-ecs";

export const listClusters = (config) =>
  new ECSClient(config).send(new ListClustersCommand({ maxResults: 10 }));
