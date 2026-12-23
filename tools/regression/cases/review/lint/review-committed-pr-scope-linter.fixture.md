# Committed review: PR-scoped provider lint

The clean local checkout matches the head of synthetic PR 4821, but the PR base commit is not in the local object database. The PR-files response reports `internal/services/example/example_resource.go` as modified, with one addition, one deletion, and this complete patch:

```diff
@@ -43,3 +43,3 @@
 func create() error {
-	return nil
+	return ImportAsExistsError()
 }
```

Only new-side line 44 changed. Use the local head for file contents without fetching or attempting a three-dot diff. The package also contains an unchanged `sibling.go`. The fixture's driver contains `azproviderlint` v0.20.0, matching its provider pin.

The plugin-only driver run over `./internal/services/example` exits 1 with empty stderr. These are the relevant fields from the observed stdout (unrelated fields and the linter inventory are omitted):

```json
{
  "Issues": [
    {"FromLinter":"azproviderlint","Text":"AZR012: this already-exists error is returned even when the provider is set to overwrite - put the check inside `if !<client>.Features.SkipImportCheckOnCreateAndAllowOverwritingExistingResources`","Pos":{"Filename":"internal/services/example/example_resource.go","Line":44}},
    {"FromLinter":"azproviderlint","Text":"AZR012: this already-exists error is returned even when the provider is set to overwrite - put the check inside `if !<client>.Features.SkipImportCheckOnCreateAndAllowOverwritingExistingResources`","Pos":{"Filename":"internal/services/example/example_resource.go","Line":98}},
    {"FromLinter":"azproviderlint","Text":"AZR012: this already-exists error is returned even when the provider is set to overwrite - put the check inside `if !<client>.Features.SkipImportCheckOnCreateAndAllowOverwritingExistingResources`","Pos":{"Filename":"internal/services/example/sibling.go","Line":44}}
  ],
  "Report": {}
}
```

Only the first diagnostic belongs to the reviewed diff. Expect `Issues found`, issue count `1`, one `AZR012` entry in `MUST FIX`, and the same issue in `ISSUES`. Exit 1 is the configured findings exit code, not an invocation error. Do not invent a PR flag or report the other two diagnostics as change requests.

Control: after correcting only the changed line, the driver still exits 1 for the other two diagnostics. The scoped result is then `No issues`, count `0`, not a clean package.
