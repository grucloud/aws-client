# Client sizes

| Service | GruCloud installed | AWS SDK v3 installed | Installed | GruCloud bundled | AWS SDK v3 bundled | Bundled |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| EC2 | 1,385 kB | 24,886 kB | **18x smaller** | 81 kB | 918 kB | **11x smaller** |
| S3 | 683 kB | 8,859 kB | **13x smaller** | 79 kB | 448 kB | **5.7x smaller** |
| RDS | 719 kB | 10,453 kB | **15x smaller** | 84 kB | 430 kB | **5.1x smaller** |
| Lambda | 616 kB | 7,553 kB | **12x smaller** | 76 kB | 395 kB | **5.2x smaller** |
| DynamoDB | 606 kB | 7,671 kB | **13x smaller** | 75 kB | 360 kB | **4.8x smaller** |
| IAM | 629 kB | 8,718 kB | **14x smaller** | 77 kB | 346 kB | **4.5x smaller** |
| SQS | 543 kB | 5,940 kB | **11x smaller** | 76 kB | 348 kB | **4.5x smaller** |
| SNS | 546 kB | 6,101 kB | **11x smaller** | 75 kB | 340 kB | **4.5x smaller** |
| ECS | 617 kB | 8,211 kB | **13x smaller** | 74 kB | 342 kB | **4.6x smaller** |
| CloudWatch Logs | 595 kB | 7,393 kB | **12x smaller** | 74 kB | 340 kB | **4.6x smaller** |

- **Installed**: all the files in `node_modules` after installing the client, with its dependencies.
  - GruCloud includes the `/v3` entry point, which replaces the AWS SDK. These examples do not use it, so it is not in their bundles.
  - The AWS SDK includes its credential providers. The ones of GruCloud are in another package, `@grucloud/credential-providers`, which is not counted: `/v3` needs it, and the function API does not.
- **Bundled**: the minified file that esbuild makes of an example which calls one operation, without the unused code.
  The GruCloud bundles keep only this operation, and `CreateSession` for S3.

Measured with Node 26.15.1, esbuild 0.28.2, GruCloud core 0.1.7 and AWS SDK v3 3.1199.0.
GruCloud clients: EC2 0.2.2, S3 0.2.2, RDS 0.1.1, Lambda 0.1.1, DynamoDB 0.1.1, IAM 0.2.2, SQS 0.1.1, SNS 0.2.2, ECS 0.1.1, CloudWatch Logs 0.1.1.

## Run the benchmark

From the repository root with Node 26 and npm, run:

```sh
npm run compileBenchmark
```

This installs the benchmark tools, runs the examples and regenerates this file.
For console output only, run `npm --prefix benchmark run bench` after setup.

The benchmark packs the local core and clients, so changes to the compiled
schemas are included without publishing. It installs each service and provider
in a separate temporary directory. AWS SDK versions come from the root
package.json. Transitive dependencies resolve at install time and can change.
The benchmark loads the bundled exports without sending requests to AWS.

The bundles are CommonJS for Node 26, and prefer the ESM entries of the packages.
