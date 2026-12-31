# CustomizeDiff, unknown values and boolean comparisons

This companion illustrates the [implementation contract](../../contracts/implementation.md).

When selected, read this guide to EOF and verify `AZURE-DIFF-EOF` as the final marker. Stop if either check fails.

<a name="azure-diff"></a>

## CustomizeDiff Validation

### Standard CustomizeDiff Pattern

Choose [CustomizeDiff imports][impl-diff-imports] for the implementation approach.

<a name="azure-diff-booleans"></a>

### Boolean Comparison Best Practices in CustomizeDiff

For two known booleans, `oldEnabled && !newEnabled` expresses a transition from true to false. A `ForceNewIfChange` predicate receives `ctx`, `old`, `new`, and `meta`, not a diff. It cannot check `NewValueKnown`, another field or configuration presence by itself. `ForceNewIf` passes the diff to its predicate. A [direct callback][impl-replacement] can also propagate errors from a lookup or `ForceNew` itself.

### Azure-Specific CustomizeDiff Use Cases

For a fixed set of SKU values, use schema validation. If a feature is only available with certain SKUs and the schema cannot express the relationship, a plan-time check can compare the two known values. Do not infer restrictions from a different API version or service.

<a name="azure-unknown-values"></a>

### Unknown `cty.Value` Traversal Pattern

Under [IMPL-SCHEMA-013], retrieving a `cty.Value` is different from reading its contents. An unknown list is not null, so `IsNull()` alone does not protect `LengthInt()`.

For a schema with a `conditions` list of objects, this is unsafe even if the root config object is known and non-null:

```go
conditions := rawConfig.GetAttr("conditions")
if conditions.IsNull() || conditions.LengthInt() == 0 {
    return nil
}
conditionBlock := conditions.AsValueSlice()[0].AsValueMap()
```

In this example each condition has a `match_values` list. A known list length does not prove that the first element is a known object, or that its attributes are known. This check validates only the first condition and only when its `match_values` is explicitly configured:

```go
raw := diff.GetRawConfig()
if !raw.IsKnown() || raw.IsNull() {
	return nil
}
conditions := raw.GetAttr("conditions")
if !conditions.IsKnown() || conditions.IsNull() || conditions.LengthInt() == 0 {
	return nil
}
first := conditions.AsValueSlice()[0]
if !first.IsKnown() || first.IsNull() {
	return nil
}
matches := first.GetAttr("match_values")
if !matches.IsKnown() || matches.IsNull() {
	return nil
}
if matches.LengthInt() == 0 {
	return errors.New("`conditions.0.match_values` cannot be empty when configured")
}
return nil
```

Here the length of `match_values` can be known even if a string inside it is unknown. `matches.IsWhollyKnown()` would unnecessarily defer that length check. To compare the strings, check each one before `AsString()`; even a wholly known list can contain nulls.

**Choosing a lookup.** For the declared top-level boolean in the [callback example][impl-diff], this alternative runs after establishing that `mode` is `active`. Use `github.com/hashicorp/go-cty/cty` with the direct Plugin SDK diff:

```go
func validateActive(diff *pluginsdk.ResourceDiff) error {
	enabled, diags := diff.GetRawConfigAt(cty.GetAttrPath("enabled"))
	if diags.HasError() {
		return errors.New("reading `enabled` from the resource configuration failed")
	}
	if enabled.IsKnown() && !enabled.IsNull() && !enabled.True() {
		return errors.New("`enabled` cannot be `false` when `mode` is `active`")
	}
	return nil
}
```

An unknown boolean can arrive without an error. In contrast, `conditions[0].match_values` can report an invalid path when `conditions` is unknown or empty, just as for a misspelled attribute. Use the [stepwise traversal example][azure-unknown-values] to distinguish those cases without suppressing diagnostics. A list index is not a set position; a map key uses an index step, not an object attribute.

**Diff suppression.** The Plugin SDK passes `*pluginsdk.ResourceData` to `DiffSuppressFunc`, not the `*pluginsdk.ResourceDiff` used in [CustomizeDiff][impl-diff]. Under [IMPL-SCHEMA-013], guard the raw value in either callback.

In this [compatibility exception][edge-zone-suppression], replacing an existing allocation would change its IP range. Only the pre-6.0 schema uses this callback to preserve an existing `edge_zone` when configuration omits it. Both modes retain the normal zone comparison.

```go
func suppressEdgeZoneDiff(key, old, next string, d *pluginsdk.ResourceData) bool {
	if old != "" && next == "" && d != nil && edgeZoneOmitted(d.GetRawConfig()) {
		return true
	}
	return edgezones.DiffSuppressFunc(key, old, next, d)
}

func edgeZoneOmitted(raw cty.Value) bool {
	if !raw.IsKnown() || raw.IsNull() || !raw.Type().IsObjectType() || !raw.Type().HasAttribute("edge_zone") {
		return false
	}
	zone := raw.GetAttr("edge_zone")
	return zone.IsKnown() && zone.IsNull()
}
```

An empty diff string alone does not prove omission. Missing configuration, an unknown zone and an explicit `""` do not qualify. An unrelated unknown does not prevent checking the zone.

The [plan checks][edge-zone-plans] distinguish omission with the exception (no change) from omission without it (replacement). Adding a zone or changing to a different zone still requires replacement. Returning `false` leaves the diff to the SDK: an unknown zone stays unknown and the SDK can still mark this `ForceNew` field for replacement.

### Zero Value Validation Pattern

The [typed and untyped callback example][impl-diff] shows why an explicit `false` can be invalid while omission is valid and an unknown expression cannot yet be judged. This applies to cross-field checks on configured inputs, not to every optional argument or every use of a Go zero value.

### Field Removal ForceNew Pattern

Under [IMPL-SCHEMA-020], compare the [one-way feature][impl-replacement] with an [omitted computed argument][schema-optional-computed] that retains its prior value. Only the first removal plans a change that requires recreation. If a related field alone changes, check whether that transition requires replacement on the changed field. `diff.ForceNew(key)` fails on an unchanged key. `diff.SetNew` can only override a computed attribute and is not a prerequisite for replacement on an already changed key.

---

<!-- Contract Rule References -->

[IMPL-SCHEMA-013]: ../../rules/implementation/IMPL-SCHEMA-013.md#impl-schema-013
[IMPL-SCHEMA-020]: ../../rules/implementation/IMPL-SCHEMA-020.md#impl-schema-020

<!-- Internal Section Anchors -->

[azure-unknown-values]: #azure-unknown-values

<!-- Cross-Document Section Anchors -->

[impl-diff]: ./implementation-diff.md#impl-diff
[impl-diff-imports]: ./implementation-import.md#impl-diff-imports
[impl-replacement]: ./implementation-diff.md#impl-replacement
[schema-optional-computed]: ./schema-tests.md#schema-optional-computed

<!-- External Sources and Examples -->

[edge-zone-plans]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/network/resources/public_ip_prefix/resource_test.go#L291-L327
[edge-zone-suppression]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/network/resources/public_ip_prefix/r_schema.go#L86-L107

<!-- AZURE-DIFF-EOF -->
