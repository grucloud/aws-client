import { sqs, ListQueues } from "@grucloud/aws-client-sqs";

export const listQueues = (config) =>
  sqs(config)(ListQueues, { MaxResults: 10 });
