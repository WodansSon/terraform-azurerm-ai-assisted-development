Part of the [owning contract](../../contracts/review-linter.md). Read this rule to EOF and verify `REVIEW-LINT-004-EOF` as the final marker.

<a name="review-lint-004"></a>

### REVIEW-LINT-004: Attribute findings to reviewed changes only

- For each `Issues[]` item from `FromLinter: "azproviderlint"`, normalize `Pos.Filename` to a repo-relative path and match `Pos.Line` (or its explicit `LineRange.From` through `LineRange.To`) against the selected new-side lines for that path. Do not match by basename alone. Do not turn another tool's diagnostic into an Azure rule.
- Surface **every matching finding** both as a blocking review Issue and as one actionable `mustFix` entry. Do not surface unchanged lines or siblings just because their package was analyzed. Account for excluded diagnostics in the summary, not in `ISSUES` or `MUST FIX`.

<!-- REVIEW-LINT-004-EOF -->
