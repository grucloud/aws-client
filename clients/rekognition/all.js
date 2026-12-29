import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { rekognition as namedRekognition } from "./rekognition.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(Object.keys(actions));

export const rekognition = byName({ factory: namedRekognition, actions });
