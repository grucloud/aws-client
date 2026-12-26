import { keys } from "riocuru";
import { client } from "../../src/client.js";
import model from "./sts.json" with { type: "json" };

export const operations = Object.freeze(keys(model.operations));

export const sts = client({ service: "sts", model });
