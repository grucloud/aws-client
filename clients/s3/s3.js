import { keys } from "riocuru";
import { client } from "@grucloud/aws-client-core";
import model from "./s3.json" with { type: "json" };

export const operations = Object.freeze(keys(model.operations));

export const s3 = client({ service: "s3", model });
