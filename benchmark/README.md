# EC2 and S3 client sizes

| Service | Size in bytes |  GruCloud | AWS SDK v3 |   GruCloud vs AWS |
| ------- | ------------- | --------: | ---------: | ----------------: |
| EC2     | Installed     | 1,346,020 | 24,517,198 | **94.5% smaller** |
| EC2     | Bundled       |    76,502 |    902,105 | **91.5% smaller** |
| EC2     | Gzipped       |    25,299 |    242,829 | **89.6% smaller** |
| S3      | Installed     |   644,245 |  8,574,674 | **92.5% smaller** |
| S3      | Bundled       |    73,943 |    432,912 | **82.9% smaller** |
| S3      | Gzipped       |    24,777 |    133,060 | **81.4% smaller** |

Tree shaking keeps the GruCloud operations of each example. The EC2 bundle retains
`DescribeInstances` (1 of 869), S3 retains `ListObjectsV2` and `CreateSession` (2 of 114), which its
client needs for the directory buckets, as the one of the AWS SDK.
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
