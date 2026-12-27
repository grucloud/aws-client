import { keys } from "riocuru";
import { client, presigner } from "@grucloud/aws-client-core";
import model from "./s3.json" with { type: "json" };

const definition = { service: "s3", model };

export const operations = Object.freeze(keys(model.operations));

export const s3 = client(definition);

// The same as s3, but gives the signed URL of the request
export const s3Presigner = presigner(definition);
