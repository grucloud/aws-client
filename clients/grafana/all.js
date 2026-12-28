import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { grafana as namedGrafana } from "./grafana.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const grafana = byName({ factory: namedGrafana, actions });
