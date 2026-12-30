import { iam, ListRoles } from "@grucloud/aws-client-iam";

export const listRoles = (config) => iam(config)(ListRoles, { MaxItems: 10 });
