# EC2 and S3 client sizes

| Service | Size in bytes |  GruCloud | AWS SDK v3 |   GruCloud vs AWS |
| ------- | ------------- | --------: | ---------: | ----------------: |
| EC2     | Installed     | 1,149,682 | 24,517,198 | **95.3% smaller** |
| EC2     | Bundled       |    71,600 |    902,153 | **92.1% smaller** |
| EC2     | Gzipped       |    23,523 |    242,850 | **90.3% smaller** |
| S3      | Installed     |   548,516 |  8,574,674 | **93.6% smaller** |
| S3      | Bundled       |    65,069 |    432,943 | **85.0% smaller** |
| S3      | Gzipped       |    21,787 |    133,068 | **83.6% smaller** |

Tree shaking keeps one GruCloud operation per example. The EC2 bundle retains
`DescribeInstances` (1 of 869) and S3 retains `ListObjectsV2` (1 of 112).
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

Node 26.15.1, esbuild 0.28.2, GruCloud clients 0.2.1, core 0.1.5 and AWS SDK v3 3.1197.0.
