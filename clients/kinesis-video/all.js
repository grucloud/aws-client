import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { kinesisVideo as namedKinesisVideo } from "./kinesis-video.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const kinesisVideo = byName({ factory: namedKinesisVideo, actions });
