Part of the [owning contract](../../contracts/review-linter.md). Read this rule to EOF and verify `REVIEW-LINT-002A-EOF` as the final marker.

<a name="review-lint-002a"></a>

### REVIEW-LINT-002A: Use the provider's pinned build

- For eligible Go lines, resolve the reviewed Git root (`git rev-parse --show-toplevel`) and verify the [selected snapshot][REVIEW-LINT-002E]. Before probing WSL or looking for a binary, read the `azproviderlint` target in that revision's `GNUmakefile`. Follow the driver used by its `run` command through variable definitions, build prerequisites and the custom build's working directory to the actual configuration file. Read these as data; do not run Make, evaluate shell expressions or choose paths by version, search order or existing binaries.
- Cross-check the driver's path against the configuration's `name` and `destination` relative to the build directory (the build directory itself when `destination` is omitted). Read the `github.com/katbyte/azproviderlint` module pin from that configuration and verify the plugin registration in `.golangci.yml`. Require one consistent configuration and driver path inside the checkout. Use Git-root-relative paths as literal arguments throughout, never as shell code.
- Only for a revision verified to predate integration, report `Not run`: `This revision predates AzureRM's azproviderlint integration. No setup action is needed.` For missing, ambiguous or contradictory evidence, report `Not run` with the specific reason. In either case, skip the probe and driver without suggesting a build. A missing familiar path does not establish the revision's age.
- When starting from Windows, verify WSL can run a command **in the reviewed checkout** before checking for the driver. From PowerShell at the reviewed root, pass the resolved configuration path as `$configPath` to `wsl.exe --cd "$PWD" --exec ls -d -- "$configPath"`. Require exit 0 and that relative path on stdout; finding `wsl.exe` alone is not sufficient. If already in WSL, use the current shell directly. On native Linux or macOS, use the native Go development shell without probing WSL.
- If the launcher is missing, the distribution cannot start, or the probe cannot access the checkout, report `Not run` with the observed reason and continue the review without lint coverage. Do not invoke the driver, prescribe a driver build, or install WSL. This is a lint prerequisite, not a review or installer prerequisite.
- In that same environment, distinguish a missing driver from an inaccessible, non-executable or incompatible file. Never run or replace a tracked or review-supplied binary, a link or a path redirected outside the checkout. For an existing regular executable, use `go version -m` to verify the `github.com/katbyte/azproviderlint` dependency against the pin. Report the **plugin** version, not the golangci-lint driver version. Reuse a verified match without asking or building.
- Only confirmed absence or a readable, different plugin version selects [REVIEW-LINT-002F]. Missing metadata, a module replacement, an access error or a platform mismatch is not a version mismatch. For those failures report `Not run` with the path and reason, without offering setup.
- A skipped check is neither a pass nor a blocking finding. Continue the review without lint coverage and supply [recovery guidance][REVIEW-LINT-005]. Outside the approved build in [REVIEW-LINT-002F], do not install tools, build or download dependencies. Never switch checkouts or borrow another binary.

For example, a build in `scripts` using `scripts/.custom-gcl.yml` with `name: golangci-with-modules` and no destination produces `scripts/golangci-with-modules`. If the target instead builds in `.tools` using `.tools/.custom-gcl.yml` with `destination: ./bin`, verify `.tools/bin/golangci-with-modules`, even if the old binary remains. If the target still invokes the old path but builds the new one, report the conflict, not a missing build.

<!-- Contract Rule References -->

[REVIEW-LINT-002E]: ./REVIEW-LINT-002E.md#review-lint-002e
[REVIEW-LINT-002F]: ./REVIEW-LINT-002F.md#review-lint-002f
[REVIEW-LINT-005]: ./REVIEW-LINT-REPORT.md#review-lint-005

<!-- REVIEW-LINT-002A-EOF -->
