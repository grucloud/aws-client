# EC2 and S3 client sizes

| Service | Size in bytes |  GruCloud | AWS SDK v3 |   GruCloud vs AWS |
| ------- | ------------- | --------: | ---------: | ----------------: |
| EC2     | Installed     | 1,046,184 | 24,517,198 | **95.7% smaller** |
| EC2     | Bundled       |    67,045 |    902,153 | **92.6% smaller** |
| EC2     | Gzipped       |    21,769 |    242,850 | **91.0% smaller** |
| S3      | Installed     |   510,273 |  8,574,674 | **94.0% smaller** |
| S3      | Bundled       |    60,514 |    432,943 | **86.0% smaller** |
| S3      | Gzipped       |    20,036 |    133,068 | **84.9% smaller** |

Tree shaking keeps one GruCloud operation per example. The EC2 bundle retains
`DescribeInstances` (1 of 869) and S3 retains `ListObjectsV2` (1 of 111).
The benchmark fails if another operation survives.

## Run the benchmark

Run from the repository root with Node 26 and npm.

```sh
cd benchmark
npm ci
npm run bench
```

The benchmark packs the local core and clients, so changes to the compiled
schemas are included without publishing. It installs each service and provider
in a separate temporary directory. AWS SDK versions come from the root
package.json. Transitive dependencies resolve at install time and can change.
The benchmark loads the bundled exports without sending requests to AWS.

Installed size counts regular files in `node_modules`, including dependencies.
Bundle and gzip sizes use minified Node 26 CommonJS output with tree shaking
enabled and ESM entries preferred. The runner also reports sizes with tree
shaking disabled.

Node 26.15.1, esbuild 0.28.2, GruCloud clients 0.2.0, core 0.1.5 and AWS SDK v3 3.1197.0.
