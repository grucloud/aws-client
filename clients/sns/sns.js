import { keys } from "riocuru";
import { client } from "@grucloud/aws-client-core";
import model from "./sns.json" with { type: "json" };

export const operations = Object.freeze(keys(model.operations));

export const sns = client({ service: "sns", model });
