Part of the [owning contract](../../contracts/review-linter.md). Read this rule file to EOF and verify `REVIEW-LINT-INVOCATION-EOF` as the final marker.

<a name="review-lint-002b"></a>

### REVIEW-LINT-002B: Run once and block until completion

- Launch one synchronous lint run. If the terminal returns control early, wait for that same process. Do not classify partial output, narrate the wait, resume the audit, terminate the process, or start a second pass.

<a name="review-lint-002c"></a>

### REVIEW-LINT-002C: Use structured output and concrete package arguments

- From the reviewed root with its `.golangci.yml`, use the exact driver verified under [REVIEW-LINT-002A]. Replace `{{DRIVER_PATH}}` with its root-relative path and the example package with **separate, quoted arguments**, one literal `./`-prefixed package directory per distinct parent of an eligible Go file, in lexical order. Do not interpolate raw diff text into shell code.

```sh
"./{{DRIVER_PATH}}" run --enable-only azproviderlint --output.json.path=stdout --show-stats=false --issues-exit-code=1 "./internal/services/{{SERVICE_NAME}}"
```

- Do not pass individual files, a recursive `./...`, a PR number, a standalone rule selector, or `--fix`. Keep stderr available for failure diagnosis but separate from JSON; do not merge it into stdout or scrape human-readable statistics.

<!-- Contract Rule References -->

[REVIEW-LINT-002A]: ./REVIEW-LINT-002A.md#review-lint-002a

<!-- REVIEW-LINT-INVOCATION-EOF -->
