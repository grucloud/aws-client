# Client sizes

| Service | GruCloud installed | AWS SDK v3 installed | Installed | GruCloud bundled | AWS SDK v3 bundled | Bundled |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| EC2 | 1,183 kB | 24,886 kB | **21x smaller** | 57 kB | 918 kB | **16x smaller** |
| S3 | 475 kB | 8,859 kB | **19x smaller** | 54 kB | 448 kB | **8.3x smaller** |
| RDS | 511 kB | 10,453 kB | **20x smaller** | 60 kB | 430 kB | **7.2x smaller** |
| Lambda | 409 kB | 7,553 kB | **18x smaller** | 51 kB | 395 kB | **7.8x smaller** |
| DynamoDB | 399 kB | 7,671 kB | **19x smaller** | 50 kB | 360 kB | **7.2x smaller** |
| IAM | 421 kB | 8,718 kB | **21x smaller** | 52 kB | 346 kB | **6.7x smaller** |
| SQS | 335 kB | 5,940 kB | **18x smaller** | 52 kB | 348 kB | **6.7x smaller** |
| SNS | 338 kB | 6,101 kB | **18x smaller** | 50 kB | 340 kB | **6.7x smaller** |
| ECS | 409 kB | 8,211 kB | **20x smaller** | 49 kB | 342 kB | **7.0x smaller** |
| CloudWatch Logs | 387 kB | 7,393 kB | **19x smaller** | 50 kB | 340 kB | **6.9x smaller** |

- **Installed**: all the files in `node_modules` after installing the client, with its dependencies.
  - GruCloud includes the `/v3` entry point, which replaces the AWS SDK. These examples do not use it, so it is not in their bundles.
  - The AWS SDK includes its credential providers. The ones of GruCloud are in another package, `@grucloud/credential-providers`, which is not counted: `/v3` needs it, and the function API does not.
- **Bundled**: the minified file that esbuild makes of an example which calls one operation, without the unused code.
  The GruCloud bundles keep only this operation, and `CreateSession` for S3.

Measured with Node 26.15.1, esbuild 0.28.2, GruCloud core 0.3.0 and AWS SDK v3 3.1199.0.
GruCloud clients: EC2 0.4.0, S3 0.4.0, RDS 0.2.2, Lambda 0.3.0, DynamoDB 0.3.0, IAM 0.3.2, SQS 0.2.2, SNS 0.3.1, ECS 0.3.0, CloudWatch Logs 0.3.0.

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
