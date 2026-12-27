import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { ec2 as namedEC2 } from "./ec2.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const ec2 = byName({ factory: namedEC2, actions });
