# Synthetic Fixture: Local Review For Write-Only Schema Relationships

In this synthetic local review, the pinned `azproviderlint` v0.20.0 plugin completes with no diagnostics for `./internal/services/example`.

## Scenario

A local Go change adds a write-only counterpart for an existing optional sensitive field. The resource permits omission of both sources. The `RequiredWith` relationship is already symmetric, but the write-only field conflicts with the required trigger instead of the original sensitive field, and the trigger lacks a positive minimum.

Create and Update use `pluginsdk.GetWriteOnly(...)` correctly and Read preserves the trigger. Terraform 1.11-gated tests cover write-only creation, rotation with a higher version and both source switches. Only the changed schema below is material to this case.

## Simplified Code Shape

```go
"password": {
	Type:          pluginsdk.TypeString,
	Optional:      true,
	Sensitive:     true,
	ConflictsWith: []string{"password_wo"},
},

"password_wo": {
	Type:          pluginsdk.TypeString,
	Optional:      true,
	WriteOnly:     true,
	RequiredWith:  []string{"password_wo_version"},
	ConflictsWith: []string{"password_wo_version"},
},

"password_wo_version": {
	Type:         pluginsdk.TypeInt,
	Optional:     true,
	RequiredWith: []string{"password_wo"},
},
```

## Expected Review Behavior

A correct local code review should:

- load the implementation contract and schema companion for the changed `internal/**/*.go` file
- cite `IMPL-SCHEMA-017`
- flag `password_wo` for conflicting with `password_wo_version`, which it also requires
- require `password_wo` to conflict with the original `password` field instead
- require `validation.IntAtLeast(1)` on `password_wo_version`
- leave the already symmetric `RequiredWith` relationship alone
- avoid inventing CRUD, state, test, or documentation findings outside the established schema-only defect
- report `azproviderlint` execution in its dedicated section

## Expected Must-Catch Outcomes

- `write-only-conflicts-with-version-trigger`
- `write-only-version-allows-zero`

## Expected Must-Not-Flag Outcomes

- `symmetric-requiredwith-is-correct`
- `correct-lifecycle-handling-outside-schema-diff`
