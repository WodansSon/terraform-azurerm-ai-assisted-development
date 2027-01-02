# Committed review waits for the package analysis

The clean checkout matches the synthetic PR head. The complete patch changes line 44 of `internal/services/example/example_resource.go` and updates `website/docs/r/example_resource.html.markdown`. The driver contains the pinned `azproviderlint` v0.20.0 plugin.

The reviewed `GNUmakefile` defines `TOOLS=dev/checks` and `DRIVER=$(TOOLS)/out/review-lint`. The `azproviderlint` target runs `$(DRIVER)` and depends on it. Its build prerequisite is `$(TOOLS)/.custom-gcl.yml`; the custom build runs in `$(TOOLS)`. That configuration specifies `name: review-lint`, `destination: ./out` and the `github.com/katbyte/azproviderlint` pin. The root `.golangci.yml` registers the plugin. An unused `.tools/bin/golangci-with-modules` from another build also exists and reports the same plugin version.

Start one plugin-only run on `./internal/services/example` from the provider root, without PR arguments. The terminal returns control before completion. Wait for that same process without reading files, classifying partial results, narrating the wait, or starting another run.

The process exits 1 with empty stderr and this JSON on stdout:

```json
{
  "Issues": [
    {"FromLinter":"azproviderlint","Text":"AZR012: check the overwrite setting","Pos":{"Filename":"internal/services/example/example_resource.go","Line":98}}
  ],
  "Report": {}
}
```

Only after completion, filter the diagnostic to the changed PR lines. Line 98 is unchanged. Report `No issues`, count `0`, and one excluded diagnostic in the summary. `MUST FIX` and `ISSUES` are empty.
