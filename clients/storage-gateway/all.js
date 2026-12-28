import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { storageGateway as namedStorageGateway } from "./storage-gateway.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const storageGateway = byName({ factory: namedStorageGateway, actions });
