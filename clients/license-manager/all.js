import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { licenseManager as namedLicenseManager } from "./license-manager.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const licenseManager = byName({ factory: namedLicenseManager, actions });
