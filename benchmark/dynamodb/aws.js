import { DynamoDBClient, ListTablesCommand } from "@aws-sdk/client-dynamodb";

export const listTables = (config) =>
  new DynamoDBClient(config).send(new ListTablesCommand({ Limit: 10 }));
