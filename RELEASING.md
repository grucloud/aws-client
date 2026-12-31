# Releasing AWS clients

Run the commands from the workspace root. For a package that has never been
published, follow [First publication](#first-publication) before enabling
[trusted publishing](#trusted-publishing).

## Release changed packages

Preview a release from the workspace root.

```sh
npm run release:patch -- --dry-run
npm run release:minor -- --dry-run
npm run release:major -- --dry-run
```

The preview compares committed files at HEAD with the nearest reachable
`v*` release tag. It checks each workspace's published files and package
manifest. Root tooling and test-only edits do not trigger releases. The preview
does not run checks, write files, contact npm or push to GitHub.

The requested bump applies independently to the tag and each changed
package. If a dependency range excludes a new workspace version, the script
updates it and gives otherwise unchanged dependents a patch bump. Peer ranges
retain earlier compatible versions. A minor bump to the shared types package
can therefore trigger patches across all clients.

To release, start on a clean, up-to-date `main` with tags fetched and omit
`-- --dry-run`. For example, `npm run release:minor` runs lint and coverage,
updates manifests and the lockfile, commits, tags and pushes the branch and
tag atomically to origin. GitHub Actions then publishes pending packages.
If the push fails, the commit and tag remain local.

## Release existing packages manually

1. Bump each changed package, including `@grucloud/aws-client-types` when its
   declarations change. Update dependent version ranges as needed. For example,
   `^0.1.0` excludes `0.2.0`.
2. Run `npm install` to refresh the lockfile. Preview all pending releases with
   `npm run release:publish -- --dry-run`.
3. Commit the changes and push `main`.
4. Push a new `v*` tag or run the [publish workflow](.github/workflows/publish.yml)
   manually on `main`. The workflow does not run the tests: wait until CI passes
   on this commit first.

`npm run release:publish` publishes missing workspace versions: the shared
packages first, then the others, eight at a time. The tag triggers the
workflow. Each package gets the version from its own `package.json`. If a
release fails partway through, rerun the workflow. It skips versions already on
npm.

## First publication

Sign in with `npm login`. Preview pending versions before publishing because
the release command covers every workspace.

```sh
npm run release:publish -- --dry-run
npm run release:publish
```

Once the new package exists on npm, configure its trusted publisher for
future releases.

## Trusted publishing

Use an interactive terminal with npm 11.15 or later and two-factor
authentication enabled on your npm account.

### Configure most or all packages

```sh
npm run release:trust -- --bulk --dry-run
npm run release:trust -- --bulk
```

The preview lists the target workspaces without contacting npm. Bulk mode
requests publish permission for `grucloud/aws-client` via `publish.yml` directly,
saving a separate authenticated lookup per package. It skips overlapping
publisher conflicts and leaves existing permissions intact. A package with
a different publisher can gain this publisher too.

Approve npm authentication in the browser when prompted. Select the five-minute
option if offered to reduce repeat approvals. npm controls the duration and
may require another approval. The script spaces requests two seconds apart.
To resume after an interruption, start at the last package shown.

```sh
npm run release:trust -- --bulk --from @grucloud/aws-client-ec2
```

### Check before configuring

```sh
npm run release:trust -- --dry-run
npm run release:trust
```

Without `--bulk`, the script checks each package first and skips any package
with an existing publisher. The dry run checks trust without making changes.
npm can require authentication for each lookup as well as each write.
Use `npm trust list <package>` to inspect an existing configuration.

Both modes accept workspace names to limit the run. Interactive approval uses
the macOS or Linux `script` utility.

```sh
npm run release:trust -- @grucloud/aws-client-apigatewaymanagementapi @grucloud/aws-client-rds-data
```
