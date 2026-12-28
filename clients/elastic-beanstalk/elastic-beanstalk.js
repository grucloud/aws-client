import { client } from "@grucloud/aws-client-core";
import { model } from "./operations.js";
export * from "./operations.js";

export const elasticBeanstalk = client({
  service: "elastic-beanstalk",
  model,
  signingName: "elasticbeanstalk",
  isGovFips: true,
});
