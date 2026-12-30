import { LambdaClient, ListFunctionsCommand } from "@aws-sdk/client-lambda";

export const listFunctions = (config) =>
  new LambdaClient(config).send(new ListFunctionsCommand({ MaxItems: 10 }));
