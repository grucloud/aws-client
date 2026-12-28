import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { elasticBeanstalk as namedElasticBeanstalk } from "./elastic-beanstalk.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const elasticBeanstalk = byName({
  factory: namedElasticBeanstalk,
  actions,
});
