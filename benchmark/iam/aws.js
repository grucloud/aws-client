import { IAMClient, ListRolesCommand } from "@aws-sdk/client-iam";

export const listRoles = (config) =>
  new IAMClient(config).send(new ListRolesCommand({ MaxItems: 10 }));
