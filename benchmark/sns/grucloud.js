import { sns, ListTopics } from "@grucloud/aws-client-sns";

export const listTopics = (config) => sns(config)(ListTopics, {});
