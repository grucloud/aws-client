import { keys } from "riocuru";
import { client } from "../../src/client.js";
import model from "./ec2.json" with { type: "json" };

export const operations = Object.freeze(keys(model.operations));

export const ec2 = client({ service: "ec2", model, ec2Query: true });
