# Plan validation and conditional replacement

This companion illustrates the [implementation contract](../../contracts/implementation.md).

When selected, read this guide to EOF and verify `IMPLEMENTATION-DIFF-EOF` as the final marker. Stop if either check fails.

<a name="impl-diff"></a>

#### CustomizeDiff Validation Patterns

Suppose a resource accepts a required string `mode` and an optional boolean `enabled`. Its only invalid combination is `mode = "active"` with an **explicit** `enabled = false`. Omission is valid even if the schema supplies a default. This illustrates [IMPL-SCHEMA-013] in the [implementation contract](../../contracts/implementation.md), not a constraint on any Azure service.

```go
func validateExampleConfig(diff *pluginsdk.ResourceDiff) error {
	raw := diff.GetRawConfig()
	if !raw.IsKnown() || raw.IsNull() {
		return nil
	}
	mode, enabled := raw.GetAttr("mode"), raw.GetAttr("enabled")
	if !mode.IsKnown() || mode.IsNull() || !enabled.IsKnown() || enabled.IsNull() {
		return nil
	}
	if mode.AsString() == "active" && !enabled.True() {
		return errors.New("`enabled` cannot be `false` when `mode` is `active`")
	}
	return nil
}
```

In the typed callback the diff is `metadata.ResourceDiff`. `metadata.DecodeDiff(&model)` reads planned values when a model is useful; it cannot tell whether a zero value means unknown, unset, or explicitly configured.

```go
func (r ExampleResource) CustomizeDiff() sdk.ResourceFunc {
	return sdk.ResourceFunc{
		Timeout: 5 * time.Minute,
		Func: func(_ context.Context, metadata sdk.ResourceMetaData) error {
			if metadata.ResourceDiff == nil {
				return nil
			}
			return validateExampleConfig(metadata.ResourceDiff)
		},
	}
}
```

In an untyped `pluginsdk.Resource` the callback receives the diff directly:

```go
CustomizeDiff: func(_ context.Context, diff *pluginsdk.ResourceDiff, _ interface{}) error {
	return validateExampleConfig(diff)
},
```

Use the same callback wiring for the [tier and mode check][schema-capabilities] or the [conditionally required count][schema-portal]. The latter rejects omission in one mode, unlike `validateExampleConfig`. For nested traversal and a direct lookup with diagnostics, see [raw values][azure-unknown-values].

<a name="impl-replacement"></a>

#### Conditional replacement

Under [IMPL-SCHEMA-020], the invalid combination above fails even on a new object. Recreating it would not help. An immutable `name` in the [typed schema][impl-typed-resource] is different: every actual change requires `ForceNew: true`.

Now consider the [one-way feature example][schema-removal]. Either boolean is valid on Create. Update can enable the feature, but only recreation can disable it. The optional argument defaults to `false`. This helper needs the effective value, not whether the practitioner explicitly set it:

```go
func replaceOnDisable(diff *pluginsdk.ResourceDiff) error {
	const key = "irreversible_feature_enabled"
	if diff.Id() == "" || !diff.NewValueKnown(key) || !diff.HasChange(key) {
		return nil
	}
	old, next := diff.GetChange(key)
	if old.(bool) && !next.(bool) {
		return diff.ForceNew(key)
	}
	return nil
}
```

In the typed callback above, call `replaceOnDisable(metadata.ResourceDiff)` after successful independent validation. In the untyped callback pass `diff`. Propagate the error. `pluginsdk.CustomizeDiffShim` can adapt a callback but does not supply the transition evidence. Compare the [predicate signatures][azure-diff-booleans].

| Plan for this feature | Result |
| --- | --- |
| Create or second diff without prior state | Validate the new configuration; there is no old feature to disable. |
| `true` to `false`, including removal that plans the default | Replace. Returning a validation error would reject a valid configuration. |
| `false` to `true` | Update in place. Static `ForceNew` would replace unnecessarily. |
| Same value or omission that retains state | No replacement for this key. Check other changes independently. |
| Unknown new value | Defer this decision, not other validation. An unknown is not `false`. |

**Coupled changes.** In this [paired transition][replacement-pair], a valid change to `service_level` or `pool_name` alone requires replacement, but changing both together supports an in-place move. Check the actual Update operation before applying this pattern to another pair.

```go
func replaceOnSingleChange(diff *pluginsdk.ResourceDiff) error {
	const level, pool = "service_level", "pool_name"
	if diff.Id() == "" || !diff.NewValueKnown(level) || !diff.NewValueKnown(pool) {
		return nil
	}

	levelChanged := diff.HasChange(level)
	poolChanged := diff.HasChange(pool)
	if levelChanged && !poolChanged {
		return diff.ForceNew(level)
	}
	if poolChanged && !levelChanged {
		return diff.ForceNew(pool)
	}
	return nil
}
```

The helper skips only this transition on Create or the second diff without prior state. If either value is unknown, defer the pair under [IMPL-SCHEMA-013]. Continue independent validation and replacement checks even when the helper returns `nil`.

| Known changes on an existing object | Result for this pair |
| --- | --- |
| Neither | No action. |
| `service_level` only | Replace on `service_level`. |
| `pool_name` only | Replace on `pool_name`. Targeting the unchanged sibling returns `ForceNew: No changes for service_level`. |
| Both | Unless another change requires replacement, [Update][replacement-pair-update] moves the object to the target pool, waits on the new ID and saves it before Read. The request sends the target pool ID, not two independent field updates. |

<!-- Contract Rule References -->

[IMPL-SCHEMA-013]: ../../rules/implementation/IMPL-SCHEMA-013.md#impl-schema-013
[IMPL-SCHEMA-020]: ../../rules/implementation/IMPL-SCHEMA-020.md#impl-schema-020

<!-- Cross-Document Section Anchors -->

[azure-diff-booleans]: ./azure-diff.md#azure-diff-booleans
[azure-unknown-values]: ./azure-diff.md#azure-unknown-values
[impl-typed-resource]: ./implementation-guide.md#impl-typed-resource
[schema-capabilities]: ./schema-blocks.md#schema-capabilities
[schema-portal]: ./schema-validation.md#schema-portal
[schema-removal]: ./schema-tests.md#schema-removal

<!-- External Sources and Examples -->

[replacement-pair]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/netapp/resources/netapp_volume/resource.go#L99-L111
[replacement-pair-update]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/netapp/resources/netapp_volume/r_update.go#L162-L186

<!-- IMPLEMENTATION-DIFF-EOF -->
