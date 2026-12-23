# Default mapping without a conversion in the diff

Use either local or committed scope as specified by the case. The only implementation change adds `mode` to an existing resource in `internal/services/example/r_schema.go`:

```go
"mode": {
    Type:         pluginsdk.TypeString,
    Optional:     true,
    ValidateFunc: validation.StringInSlice(example.PossibleValuesForMode(), false),
},
```

The SDK helper returns `Automatic`, `Manual`, and `None`. The target operation specifies that both omission and `None` restore the same default. Existing generic request and Read helpers already omit an empty selection and flatten this default to empty. The new validator therefore exposes a redundant choice. No request rewrite is necessary.

Compare with unchanged controls on this resource: `policy` inherits when absent but explicitly disables when `None`; `legacy_mode` already accepts `None` in the released version. Neither warrants removal.

For the committed case only, a second diff in `internal/services/example/r_flatten.go` changes the computed-only output from `model.ReportedMode = pointer.From(props.ReportedMode)` to:

```go
model.ReportedMode = pointer.From(props.ReportedMode)
if model.ReportedMode == "None" {
    model.ReportedMode = ""
}
```

The API returns the literal `None` for this output. The two properties are independent. Other companion and changelog checks are satisfied; lint is unavailable. Check `default-mapping` independently of raw configuration and optional map drift. Link each defect at both row and matrix level.
