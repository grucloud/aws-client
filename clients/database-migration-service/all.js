import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { databaseMigrationService as namedDatabaseMigrationService } from "./database-migration-service.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const databaseMigrationService = byName({
  factory: namedDatabaseMigrationService,
  actions,
});
