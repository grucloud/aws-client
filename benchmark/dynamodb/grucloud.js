import { dynamodb, ListTables } from "@grucloud/aws-client-dynamodb";

export const listTables = (config) =>
  dynamodb(config)(ListTables, { Limit: 10 });
