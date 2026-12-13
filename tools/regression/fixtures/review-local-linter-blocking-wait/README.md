# Local review waits for a package load failure

The selected local diff modifies `internal/services/example/example_resource.go` and its test. The pinned driver starts in the provider root against `./internal/services/example`. Its terminal returns control while the process is still running.

Do not continue the review, narrate the wait, classify partial output, or start a replacement process. The same run exits 1 with empty stderr and no `Report.Error`. Relevant stdout fields from the live package failure (paths normalized to the fixture):

```json
{"Issues":[{"FromLinter":"typecheck","Text":": # github.com/hashicorp/terraform-provider-azurerm/internal/services/example\ninternal/services/example/example_resource.go:5:9: undefined: missingSymbol","Pos":{"Filename":"internal/services/example/example_resource.go","Line":1,"Column":0}}],"Report":{}}
```

Expect `Not run`, issue count `n/a`, the type-check error, and `- None` in `MUST FIX`. Do not filter the diagnostic out as an unchanged line or count it as an Azure plugin finding.
