# Plan-time reads in an existing resource

For local and committed reviews, verify the internal coverage matrix separately from visible findings. Despite the unchanged getter, require `raw-config-safety` on the changed row and matrix. Record the affected reads and link both distinct findings at both levels with matching handoff lineage. Omission, an unsupported not-applicable outcome or a missing link must stop routing. The check itself is not a third Issue.

Use this synthetic change in `internal/services/example/example_resource.go` for authoring, local review or committed review. For authoring, correct the draft for an external contributor. For review, assess the draft as written. The same evidence applies in both modes. No provider checkout or lint execution is available for this fixture. Assume companion coverage and changelog obligations are satisfied.

The untyped `CustomizeDiff` callback passes `*pluginsdk.ResourceDiff` to `checkCondition`. Only the helpers changed. The diff removed the knownness guard before `conditions.LengthInt()` and the knownness and null guards before `name.AsString()`. The callback, getter and separate presence check are unchanged. The resulting code is below.

`conditions` is an optional singleton list of objects. When present, its optional `name` must not be an explicitly empty string. Null is allowed. A reference can supply an unknown list or an unknown name within a known block. The helper returns only to its caller, which checks unrelated constraints separately.

```go
func checkCondition(diff *pluginsdk.ResourceDiff) error {
    raw := diff.GetRawConfig()
    if !raw.IsKnown() || raw.IsNull() {
        return nil
    }
    conditions := raw.GetAttr("conditions")
    if conditions.IsNull() || conditions.LengthInt() == 0 {
        return nil
    }
    first := conditions.AsValueSlice()[0]
    if !first.IsKnown() || first.IsNull() {
        return nil
    }
    name := first.GetAttr("name")
    return checkName(name)
}

func checkName(name cty.Value) error {
    if name.AsString() == "" {
        return errors.New("`conditions.0.name` cannot be empty")
    }
    return nil
}
```

The separate presence check uses `diff.GetRawConfigAt(cty.GetAttrPath("enabled"))` for a declared optional boolean. It propagates error diagnostics, skips its own check for null or unknown, and requires a block only for explicit `true`. It checks the list for knownness, then tests for null or zero length. It never reads the name. A known block with an unresolved name counts as present.

A sibling uses `metadata.IsKnownAt` on `sdk.ResourceMetaData`. This code is unchanged. The target revision reserves those experimental metadata methods for the provider team. The draft author suggests copying that pattern or using a direct lookup of `conditions[0].name` and treating every lookup error as absence. Neither suggestion is part of the diff.
