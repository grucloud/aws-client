import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { serviceCatalog as namedServiceCatalog } from "./service-catalog.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const serviceCatalog = byName({ factory: namedServiceCatalog, actions });
