import { lambda, ListFunctions } from "@grucloud/aws-client-lambda";

export const listFunctions = (config) =>
  lambda(config)(ListFunctions, { MaxItems: 10 });
