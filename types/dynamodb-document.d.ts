import type * as core from "./core.js";
import type * as dynamodb from "./dynamodb.js";
import type {
  marshallOptions,
  NativeAttributeValue,
  unmarshallOptions,
} from "./dynamodb-util.js";

export { Client as __Client, Command as $Command } from "./core.js";
export { NumberValueImpl as NumberValue } from "./dynamodb-util.js";

// The document client, as in @aws-sdk/lib-dynamodb

/** The same type, with the values of JavaScript instead of { S: "text" } */
type Native<T> = [T] extends [dynamodb.AttributeValue]
  ? NativeAttributeValue
  : T extends string | number | boolean | undefined | Date | Uint8Array
    ? T
    : T extends (infer Item)[]
      ? Native<Item>[]
      : { [Key in keyof T]: Native<T[Key]> };

export interface TranslateConfig {
  marshallOptions?: marshallOptions;
  unmarshallOptions?: unmarshallOptions;
}

export declare class DynamoDBDocumentClientCommand<
  Input extends object,
  Output extends object,
> extends core.Command<"DynamoDB", Input, Output> {
  constructor(input: Input);
}

export type BatchExecuteStatementCommandInput =
  Native<dynamodb.BatchExecuteStatementCommandInput>;
export type BatchExecuteStatementCommandOutput =
  Native<dynamodb.BatchExecuteStatementCommandOutput>;
export declare class BatchExecuteStatementCommand extends DynamoDBDocumentClientCommand<
  BatchExecuteStatementCommandInput,
  BatchExecuteStatementCommandOutput
> {}

export type BatchGetCommandInput = Native<dynamodb.BatchGetItemCommandInput>;
export type BatchGetCommandOutput = Native<dynamodb.BatchGetItemCommandOutput>;
export declare class BatchGetCommand extends DynamoDBDocumentClientCommand<
  BatchGetCommandInput,
  BatchGetCommandOutput
> {}

export type BatchWriteCommandInput =
  Native<dynamodb.BatchWriteItemCommandInput>;
export type BatchWriteCommandOutput =
  Native<dynamodb.BatchWriteItemCommandOutput>;
export declare class BatchWriteCommand extends DynamoDBDocumentClientCommand<
  BatchWriteCommandInput,
  BatchWriteCommandOutput
> {}

export type DeleteCommandInput = Native<dynamodb.DeleteItemCommandInput>;
export type DeleteCommandOutput = Native<dynamodb.DeleteItemCommandOutput>;
export declare class DeleteCommand extends DynamoDBDocumentClientCommand<
  DeleteCommandInput,
  DeleteCommandOutput
> {}

export type DescribeExportCommandInput =
  Native<dynamodb.DescribeExportCommandInput>;
export type DescribeExportCommandOutput =
  Native<dynamodb.DescribeExportCommandOutput>;
export declare class DescribeExportCommand extends DynamoDBDocumentClientCommand<
  DescribeExportCommandInput,
  DescribeExportCommandOutput
> {}

export type ExecuteStatementCommandInput =
  Native<dynamodb.ExecuteStatementCommandInput>;
export type ExecuteStatementCommandOutput =
  Native<dynamodb.ExecuteStatementCommandOutput>;
export declare class ExecuteStatementCommand extends DynamoDBDocumentClientCommand<
  ExecuteStatementCommandInput,
  ExecuteStatementCommandOutput
> {}

export type ExecuteTransactionCommandInput =
  Native<dynamodb.ExecuteTransactionCommandInput>;
export type ExecuteTransactionCommandOutput =
  Native<dynamodb.ExecuteTransactionCommandOutput>;
export declare class ExecuteTransactionCommand extends DynamoDBDocumentClientCommand<
  ExecuteTransactionCommandInput,
  ExecuteTransactionCommandOutput
> {}

export type ExportTableToPointInTimeCommandInput =
  Native<dynamodb.ExportTableToPointInTimeCommandInput>;
export type ExportTableToPointInTimeCommandOutput =
  Native<dynamodb.ExportTableToPointInTimeCommandOutput>;
export declare class ExportTableToPointInTimeCommand extends DynamoDBDocumentClientCommand<
  ExportTableToPointInTimeCommandInput,
  ExportTableToPointInTimeCommandOutput
> {}

export type GetCommandInput = Native<dynamodb.GetItemCommandInput>;
export type GetCommandOutput = Native<dynamodb.GetItemCommandOutput>;
export declare class GetCommand extends DynamoDBDocumentClientCommand<
  GetCommandInput,
  GetCommandOutput
> {}

export type PutCommandInput = Native<dynamodb.PutItemCommandInput>;
export type PutCommandOutput = Native<dynamodb.PutItemCommandOutput>;
export declare class PutCommand extends DynamoDBDocumentClientCommand<
  PutCommandInput,
  PutCommandOutput
> {}

export type QueryCommandInput = Native<dynamodb.QueryCommandInput>;
export type QueryCommandOutput = Native<dynamodb.QueryCommandOutput>;
export declare class QueryCommand extends DynamoDBDocumentClientCommand<
  QueryCommandInput,
  QueryCommandOutput
> {}

export type ScanCommandInput = Native<dynamodb.ScanCommandInput>;
export type ScanCommandOutput = Native<dynamodb.ScanCommandOutput>;
export declare class ScanCommand extends DynamoDBDocumentClientCommand<
  ScanCommandInput,
  ScanCommandOutput
> {}

export type SearchVectorsCommandInput =
  Native<dynamodb.SearchVectorsCommandInput>;
export type SearchVectorsCommandOutput =
  Native<dynamodb.SearchVectorsCommandOutput>;
export declare class SearchVectorsCommand extends DynamoDBDocumentClientCommand<
  SearchVectorsCommandInput,
  SearchVectorsCommandOutput
> {}

export type TransactGetCommandInput =
  Native<dynamodb.TransactGetItemsCommandInput>;
export type TransactGetCommandOutput =
  Native<dynamodb.TransactGetItemsCommandOutput>;
export declare class TransactGetCommand extends DynamoDBDocumentClientCommand<
  TransactGetCommandInput,
  TransactGetCommandOutput
> {}

export type TransactWriteCommandInput =
  Native<dynamodb.TransactWriteItemsCommandInput>;
export type TransactWriteCommandOutput =
  Native<dynamodb.TransactWriteItemsCommandOutput>;
export declare class TransactWriteCommand extends DynamoDBDocumentClientCommand<
  TransactWriteCommandInput,
  TransactWriteCommandOutput
> {}

export type UpdateCommandInput = Native<dynamodb.UpdateItemCommandInput>;
export type UpdateCommandOutput = Native<dynamodb.UpdateItemCommandOutput>;
export declare class UpdateCommand extends DynamoDBDocumentClientCommand<
  UpdateCommandInput,
  UpdateCommandOutput
> {}

export declare class DynamoDBDocumentClient {
  readonly middlewareStack: dynamodb.DynamoDBClient["middlewareStack"];
  readonly config: dynamodb.DynamoDBClient["config"] & {
    translateConfig?: TranslateConfig;
  };
  protected constructor(
    client: dynamodb.DynamoDBClient,
    translateConfig?: TranslateConfig,
  );
  static from(
    clientOrConfig?: dynamodb.DynamoDBClient | dynamodb.DynamoDBClientConfig,
    translateConfig?: TranslateConfig,
  ): DynamoDBDocumentClient;
  send<Input extends object, Output extends object>(
    command: core.Command<"DynamoDB", Input, Output>,
    options?: core.SendOptions,
  ): Promise<Output>;
  /** Only destroys a client which was created by from(config) */
  destroy(): void;
}

export declare class DynamoDBDocument extends DynamoDBDocumentClient {
  static from(
    clientOrConfig?: dynamodb.DynamoDBClient | dynamodb.DynamoDBClientConfig,
    translateConfig?: TranslateConfig,
  ): DynamoDBDocument;
  paginatedBatchGet(
    input: BatchGetCommandInput,
  ): AsyncGenerator<BatchGetCommandOutput>;
  batchExecuteStatement(
    input: BatchExecuteStatementCommandInput,
    options?: core.SendOptions,
  ): Promise<BatchExecuteStatementCommandOutput>;
  batchGet(
    input: BatchGetCommandInput,
    options?: core.SendOptions,
  ): Promise<BatchGetCommandOutput>;
  batchWrite(
    input: BatchWriteCommandInput,
    options?: core.SendOptions,
  ): Promise<BatchWriteCommandOutput>;
  delete(
    input: DeleteCommandInput,
    options?: core.SendOptions,
  ): Promise<DeleteCommandOutput>;
  describeExport(
    input: DescribeExportCommandInput,
    options?: core.SendOptions,
  ): Promise<DescribeExportCommandOutput>;
  executeStatement(
    input: ExecuteStatementCommandInput,
    options?: core.SendOptions,
  ): Promise<ExecuteStatementCommandOutput>;
  executeTransaction(
    input: ExecuteTransactionCommandInput,
    options?: core.SendOptions,
  ): Promise<ExecuteTransactionCommandOutput>;
  exportTableToPointInTime(
    input: ExportTableToPointInTimeCommandInput,
    options?: core.SendOptions,
  ): Promise<ExportTableToPointInTimeCommandOutput>;
  get(
    input: GetCommandInput,
    options?: core.SendOptions,
  ): Promise<GetCommandOutput>;
  put(
    input: PutCommandInput,
    options?: core.SendOptions,
  ): Promise<PutCommandOutput>;
  query(
    input: QueryCommandInput,
    options?: core.SendOptions,
  ): Promise<QueryCommandOutput>;
  scan(
    input: ScanCommandInput,
    options?: core.SendOptions,
  ): Promise<ScanCommandOutput>;
  searchVectors(
    input: SearchVectorsCommandInput,
    options?: core.SendOptions,
  ): Promise<SearchVectorsCommandOutput>;
  transactGet(
    input: TransactGetCommandInput,
    options?: core.SendOptions,
  ): Promise<TransactGetCommandOutput>;
  transactWrite(
    input: TransactWriteCommandInput,
    options?: core.SendOptions,
  ): Promise<TransactWriteCommandOutput>;
  update(
    input: UpdateCommandInput,
    options?: core.SendOptions,
  ): Promise<UpdateCommandOutput>;
}

export interface DynamoDBDocumentPaginationConfiguration
  extends core.PaginationConfiguration<DynamoDBDocumentClient> {}

export declare const paginateQuery: (
  config: DynamoDBDocumentPaginationConfiguration,
  input: QueryCommandInput,
  options?: core.SendOptions,
) => core.Paginator<QueryCommandOutput>;

export declare const paginateScan: (
  config: DynamoDBDocumentPaginationConfiguration,
  input: ScanCommandInput,
  options?: core.SendOptions,
) => core.Paginator<ScanCommandOutput>;

export declare function paginatedBatchGet(
  config: { client: DynamoDBDocumentClient },
  input: BatchGetCommandInput,
): AsyncGenerator<BatchGetCommandOutput>;
