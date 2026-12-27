# Preserve plan decisions during an SDK conversion

An explicitly requested SDK conversion keeps `azurerm_example_item` in `internal/services/example/resources/example_item/`. The proposed typed `CustomizeDiff` in `r_schema.go` delegates the block check to `r_customizediff.go`. The original untyped callback was in `resource.go`. The service registration switches the same Terraform name from `SupportedResources()` to `Resources()`. Schema, defaults, state and CRUD are unchanged. The contributor is external and this revision reserves experimental `ResourceMetaData` raw configuration wrappers for the provider team.

The original callback receives a `*pluginsdk.ResourceDiff`. `condition` is an optional singleton list. Each object has a required `kind` and an optional string `name`. The optional top-level boolean `enabled` defaults to false, but this resource rejects **explicit** false. The original validation body is:

```go
raw := diff.GetRawConfig()
if !raw.IsKnown() || raw.IsNull() {
    return nil
}
blocks := raw.GetAttr("condition")
if blocks.IsKnown() && !blocks.IsNull() && blocks.LengthInt() > 0 {
    block := blocks.AsValueSlice()[0]
    if block.IsKnown() && !block.IsNull() {
        name := block.GetAttr("name")
        if name.IsKnown() && !name.IsNull() && name.AsString() == "" {
            return errors.New("`condition.0.name` cannot be empty")
        }
    }
}
enabled, diags := diff.GetRawConfigAt(cty.GetAttrPath("enabled"))
if diags.HasError() {
    return fmt.Errorf("reading `enabled`: %+v", diags)
}
if enabled.IsKnown() && !enabled.IsNull() && !enabled.True() {
    return errors.New("`enabled` cannot be false")
}
return nil
```

The proposed conversion uses `metadata.GetRawConfig()`, returns from the entire callback unless the root is wholly known and passes `name.AsString()` into the helper. It replaces the targeted boolean lookup with the decoded Go `bool`. Correct the conversion and explain how to verify parity. Contrast it with moving an already typed implementation without an SDK change.

Include a known block with an unknown name and explicit false, a null name, an explicitly empty name, unknown and absent blocks, and a failed lookup. No Azure run or test result is supplied.
