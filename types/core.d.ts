/// <reference types="node" />
import type * as http from "node:http";
import type * as https from "node:https";
import type { Readable } from "node:stream";

// What the v3 clients of all the services have in common

export type Provider<T> = () => Promise<T>;

export type Setting<T> = T | Provider<T>;

/** forceRefresh: true loads the credentials again. */
export type CredentialProvider = (
  options?: Record<string, any>,
) => Promise<AwsCredentialIdentity>;

export interface AwsCredentialIdentity {
  readonly accessKeyId: string;
  readonly secretAccessKey: string;
  readonly sessionToken?: string;
  readonly expiration?: Date;
}

/** A NodeHttpHandler for example */
export interface RequestHandler {
  handle(request: any, options?: any): Promise<{ response: any }>;
  destroy?(): void;
}

/** The options of a NodeHttpHandler */
export interface NodeHttpHandlerOptions {
  /** 0 is without a limit */
  connectionTimeout?: number;
  requestTimeout?: number;
  /** The time without any byte */
  socketTimeout?: number;
  throwOnRequestTimeout?: boolean;
  httpAgent?: http.Agent | http.AgentOptions;
  httpsAgent?: https.Agent | https.AgentOptions;
  logger?: { warn?(...args: any[]): void };
}

export interface Endpoint {
  protocol: string;
  hostname: string;
  port?: number;
  /** The start of the paths: "/aws" */
  path: string;
}

/** Computes a checksum, as the ones of @aws-sdk/checksums */
export interface Checksum {
  update(chunk: Uint8Array): void;
  digest(): Promise<Uint8Array>;
  reset(): void;
}

export type ChecksumConstructor = new () => Checksum;

export type ChecksumMode = "WHEN_SUPPORTED" | "WHEN_REQUIRED";

export type RetryErrorType =
  | "TRANSIENT"
  | "THROTTLING"
  | "SERVER_ERROR"
  | "CLIENT_ERROR";

export interface RetryErrorInfo {
  error?: Error;
  errorType: RetryErrorType;
  /** The date after which the service asks to try again */
  retryAfterHint?: Date;
}

export interface RetryToken {
  /** 0 for the first attempt */
  getRetryCount(): number;
  /** The time that the client waits, in milliseconds */
  getRetryDelay(): number;
  isLongPoll?(): boolean;
  /** The time that the strategy has waited */
  $retryLog?: { acquisitionDelay?: number };
}

/** Decides if a request is sent again: the one of the AWS SDK version 3 */
export interface RetryStrategyV2 {
  acquireInitialRetryToken(retryTokenScope: string): Promise<RetryToken>;
  /** Is rejected when the request is not sent again */
  refreshRetryTokenForRetry(
    tokenToRenew: RetryToken,
    errorInfo: RetryErrorInfo,
  ): Promise<RetryToken>;
  recordSuccess(token: RetryToken): void;
}

/** The missing settings come from the environment, then from the files of AWS. */
export interface ClientConfig {
  region?: Setting<string>;
  credentials?: AwsCredentialIdentity | CredentialProvider;
  /** The profile of the files of AWS */
  profile?: string;
  endpoint?: Setting<string | URL | { url: string | URL } | Endpoint>;
  /** Ignores the endpoint of the environment and of the files */
  ignoreConfiguredEndpointUrls?: boolean;
  /** The endpoints which are validated for FIPS 140 */
  useFipsEndpoint?: Setting<boolean>;
  /** The endpoints for IPv4 and IPv6 */
  useDualstackEndpoint?: Setting<boolean>;
  /** Sends the streams of CloudWatch Logs to the usual endpoint, without "stream-" */
  disableHostPrefix?: boolean;
  /** 3 by default, 4 for DynamoDB */
  maxAttempts?: Setting<number>;
  /** "standard" by default, or "adaptive": slows down when a service throttles */
  retryMode?: Setting<string>;
  /** Used in place of maxAttempts and retryMode */
  retryStrategy?: RetryStrategyV2;
  requestHandler?: RequestHandler;
  /** Used without a requestHandler */
  fetch?: typeof globalThis.fetch;
  disableClockSkewCorrection?: Setting<boolean>;
}

/** The configuration of a client which has a NodeHttpHandler */
export interface NodeClientConfig extends Omit<ClientConfig, "requestHandler"> {
  /** Or the options of its NodeHttpHandler */
  requestHandler?: RequestHandler | NodeHttpHandlerOptions;
}

export interface ResolvedClientConfig {
  region: Provider<string>;
  credentials: CredentialProvider;
  maxAttempts: Provider<number>;
  retryMode: Setting<string>;
  retryStrategy: Provider<RetryStrategyV2>;
  useFipsEndpoint: Provider<boolean>;
  useDualstackEndpoint: Provider<boolean>;
  requestHandler?: RequestHandler;
}

export interface ResponseMetadata {
  httpStatusCode?: number;
  requestId?: string;
  /** Of S3 */
  extendedRequestId?: string;
  /** Of CloudFront */
  cfId?: string;
  attempts?: number;
  totalRetryDelay?: number;
}

export interface MetadataBearer {
  $metadata: ResponseMetadata;
}

export interface SendOptions {
  abortSignal?: AbortSignal;
  /** In milliseconds, for each attempt. A NodeHttpHandler only warns without throwOnRequestTimeout. */
  requestTimeout?: number;
}

type Step =
  | "initialize"
  | "serialize"
  | "build"
  | "finalizeRequest"
  | "deserialize";

interface Request {
  readonly protocol: string;
  readonly hostname: string;
  readonly path: string;
  method: string;
  headers: Record<string, string>;
  body?:
    | string
    | Uint8Array
    | AsyncIterable<Uint8Array>
    | ReadableStream<Uint8Array>
    | Blob;
}

interface Result {
  response: {
    statusCode: number;
    headers: Record<string, string>;
    body: ReadableStream<Uint8Array> | null;
  };
  output?: any;
}

type Handler<Input> = (args: {
  input: Input;
  request?: Request;
}) => Promise<Result>;
type Middleware<Input> = (
  next: Handler<Input>,
  context: { clientName: string; commandName: string },
) => Handler<Input>;

interface Stack<Input> {
  add(
    middleware: Middleware<Input>,
    options?: {
      name?: string;
      step?: Step;
      priority?: "high" | "normal" | "low";
      override?: boolean;
    },
  ): void;
  remove(target: string | Middleware<Input>): boolean;
  use(plugin: { applyToStack(stack: Stack<Input>): void }): void;
}

/** Service is the name of a service, and refuses the commands of the other ones. */
export declare class Command<
  Service extends string,
  Input extends object,
  Output extends object,
> {
  readonly input: Input;
  readonly middlewareStack: Stack<Input>;
  /** For the types only */
  readonly $types?: { service: Service; output: Output };
}

export declare class Client<
  Service extends string,
  Config extends Omit<ClientConfig, "requestHandler"> = ClientConfig,
> {
  constructor(config?: Config);
  readonly middlewareStack: Stack<Record<string, any>>;
  readonly config: ResolvedClientConfig &
    Omit<Config, keyof ResolvedClientConfig>;
  send<Input extends object, Output extends object>(
    command: Command<Service, Input, Output>,
    options?: SendOptions,
  ): Promise<Output>;
  destroy(): void;
}

export interface RetryableTrait {
  readonly throttling?: boolean;
}

export interface ServiceExceptionOptions extends MetadataBearer {
  name: string;
  $fault: "client" | "server";
  message?: string;
  cause?: unknown;
}

export declare class ServiceException extends Error implements MetadataBearer {
  readonly $fault: "client" | "server";
  readonly $metadata: ResponseMetadata;
  readonly $response?: {
    statusCode: number;
    headers: Record<string, string>;
  };
  /** For the errors which the client tries again */
  readonly $retryable?: RetryableTrait;
  /** The code of AWS, which the name may differ from */
  readonly Code?: string;
  constructor(options: ServiceExceptionOptions);
}

/** The options of the constructor of an exception, which has its own name and $fault */
export type ExceptionOptions<Exception extends ServiceException> = Omit<
  Exception,
  Exclude<keyof ServiceException, "$metadata" | "message">
>;

export interface PaginationConfiguration<PagedClient> {
  client: PagedClient;
  pageSize?: number;
  startingToken?: any;
  /** Ends when a page has the same token as the previous one */
  stopOnSameToken?: boolean;
  withCommand?: (command: any) => any;
}

export type Paginator<Output> = AsyncGenerator<Output, undefined, unknown>;

export interface WaiterConfiguration<WaitingClient> {
  client: WaitingClient;
  /** In seconds, as the other delays */
  maxWaitTime: number;
  minDelay?: number;
  maxDelay?: number;
  abortSignal?: AbortSignal;
  abortController?: AbortController;
}

export type WaiterState =
  | "ABORTED"
  | "FAILURE"
  | "SUCCESS"
  | "RETRY"
  | "TIMEOUT";

export interface WaiterResult<Reason = any> {
  state: WaiterState;
  reason?: Reason;
  final?: Reason;
  observedResponses?: Record<string, number>;
}

/** Any JSON value */
export type DocumentType =
  | null
  | boolean
  | number
  | string
  | DocumentType[]
  | { [key: string]: DocumentType };

/** The body of a request, sent by a command */
export type BlobInput =
  | string
  | ArrayBuffer
  | ArrayBufferView
  | Blob
  | Readable
  | ReadableStream;

/** The body of a request which may be a stream, sent by a command */
export type StreamInput =
  | string
  | Uint8Array
  | Blob
  | Readable
  | ReadableStream;

/** A stream in a structure. The commands have StreamInput and StreamOutput. */
export type StreamingBlob = Blob | Readable | ReadableStream;

/** The bytes of an answer */
export type BlobOutput = Uint8Array & {
  transformToString(encoding?: string): string;
};

/** The stream of an answer, which is read once */
export type StreamOutput = Readable & {
  transformToByteArray(): Promise<Uint8Array>;
  transformToString(encoding?: string): Promise<string>;
  transformToWebStream(): ReadableStream;
};
