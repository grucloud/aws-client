import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { deviceFarm as namedDeviceFarm } from "./device-farm.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const deviceFarm = byName({ factory: namedDeviceFarm, actions });
