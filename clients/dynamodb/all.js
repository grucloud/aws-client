import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { dynamodb as namedDynamoDB } from "./dynamodb.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const dynamodb = byName({ factory: namedDynamoDB, actions });
