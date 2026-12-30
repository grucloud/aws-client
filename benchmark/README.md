# EC2 and S3 client sizes

| Service | Size in bytes | GruCloud | AWS SDK v3 | GruCloud vs AWS |
| --- | --- | ---: | ---: | ---: |
| EC2 | Installed | 1,385,627 | 24,885,682 | **94.4% smaller** |
| EC2 | Bundled | 81,472 | 917,789 | **91.1% smaller** |
| EC2 | Gzipped | 26,956 | 248,157 | **89.1% smaller** |
| S3 | Installed | 684,140 | 8,858,998 | **92.3% smaller** |
| S3 | Bundled | 78,882 | 448,090 | **82.4% smaller** |
| S3 | Gzipped | 26,444 | 138,678 | **80.9% smaller** |

## Tree shaking

Each row compares the same minified example with esbuild tree shaking
disabled and enabled. The percentage is relative to the disabled bundle.

| Service | Client | Disabled | Enabled | Reduction |
| --- | --- | ---: | ---: | ---: |
| EC2 | GruCloud 0.2.2 | 411,743 B | 81,472 B | **80.2% smaller** |
| EC2 | AWS SDK v3 3.1199.0 | 1,036,020 B | 917,789 B | **11.4% smaller** |
| S3 | GruCloud 0.2.2 | 136,741 B | 78,882 B | **42.3% smaller** |
| S3 | AWS SDK v3 3.1199.0 | 485,637 B | 448,090 B | **7.7% smaller** |

### Retained operations

| Service | GruCloud | AWS SDK v3 |
| --- | --- | --- |
| EC2 | DescribeInstances (1/869 operations, 7578 B) | DescribeInstances |
| S3 | CreateSession, ListObjectsV2 (2/114 operations, 1787 B) | CreateSession, ListObjectsV2 |

With tree shaking enabled, the runner checks GruCloud action names in the
bundle and lists AWS SDK command modules that contribute bytes. The GruCloud
byte count covers only operations.js. S3 needs `CreateSession` for directory
buckets. The benchmark fails if the retained GruCloud operations change.

Measured with Node 26.15.1, esbuild 0.28.2 and GruCloud core 0.1.7.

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

Installed size counts regular files in `node_modules`, including dependencies.
Bundle and gzip sizes use minified Node 26 CommonJS output with tree shaking
enabled and ESM entries preferred. The runner also reports sizes with tree
shaking disabled.
