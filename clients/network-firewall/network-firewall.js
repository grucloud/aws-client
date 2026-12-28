import { client } from "@grucloud/aws-client-core";
import { model } from "./operations.js";
export * from "./operations.js";

export const networkFirewall = client({ service: "network-firewall", model });
