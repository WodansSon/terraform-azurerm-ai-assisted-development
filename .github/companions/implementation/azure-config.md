# Raw configuration and complete policy replacement

This companion illustrates the [implementation contract](../../contracts/implementation.md).

When selected, read this guide to EOF and verify `AZURE-CONFIG-EOF` as the final marker. Stop if either check fails.

## State Management with d.GetRawConfig()

<a name="azure-raw-config"></a>

### When to Use `d.GetRawConfig()` vs `d.Get()`

Under [IMPL-SCHEMA-001], distinguish the effective value from configuration presence. Compare the [typed Create examples][impl-create-presence] with the [untyped Create example][azure-raw-config]. The [experimental metadata wrappers][raw-config-wrappers] are not for general contributor use. For plan-time checks in either model, use the [diff callback example][impl-diff] instead.

**Example: configuring a value at Create**

Suppose a service applies its own timeout when the property is absent but accepts an explicit zero. In the [untyped Create][impl-untyped-resource], with a known configuration object and known top-level argument:

```go
if !pluginsdk.IsExplicitlyNullInConfig(d, "timeout_seconds") {
    parameters.TimeoutSeconds = pointer.To(int64(d.Get("timeout_seconds").(int)))
}
```

**Potentially unknown input.** The helper only checks nullness. If knownness is not established, or the checkout lacks the helper, use this alternative for the same declared argument:

```go
raw := d.GetRawConfig()
if !raw.IsKnown() || raw.IsNull() {
    return errors.New("reading configuration for `timeout_seconds`: configuration unavailable")
}
timeout := raw.GetAttr("timeout_seconds")
if !timeout.IsKnown() {
    return errors.New("reading `timeout_seconds`: value unknown during create")
}
if !timeout.IsNull() {
    parameters.TimeoutSeconds = pointer.To(int64(d.Get("timeout_seconds").(int)))
}
```

For a `*int64` field with `omitempty`, a null argument leaves the pointer nil; an explicit zero sends `0`. Omitting a property at Create does not prove that omitting it during Update restores its default. Check the [update method and clearing behavior][azure-update-method] independently.

**Nested input.** A dotted string such as `settings.0.retry_limit` is not a top-level key. Suppose `settings` is an optional `TypeList` with `MaxItems: 1` and `retry_limit` is an optional integer. In typed Create, after decoding, check the raw path for presence and take the value from the corresponding model element:

```go
raw := metadata.ResourceData.GetRawConfig()
if !raw.IsKnown() || raw.IsNull() {
	return errors.New("reading `settings`: configuration unavailable")
}
settings := raw.GetAttr("settings")
if !settings.IsKnown() {
	return errors.New("reading `settings`: value unknown during create")
}
if !settings.IsNull() && settings.LengthInt() > 0 {
	block := settings.Index(cty.NumberIntVal(0))
	if !block.IsKnown() || block.IsNull() {
		return errors.New("reading `settings.0`: block unavailable")
	}
	limit := block.GetAttr("retry_limit")
	if !limit.IsKnown() {
		return errors.New("reading `settings.0.retry_limit`: value unknown during create")
	}
	if !limit.IsNull() {
		if len(model.Settings) == 0 {
			return errors.New("decoding `settings`: configured block missing")
		}
		properties.RetryLimit = pointer.To(model.Settings[0].RetryLimit)
	}
}
```

---

## Replacing a complete policy

Unlike the [single-feature PATCH][azure-patch], this API requires both features in every changed policy. The provider owns both. Here `feature_a` is a singleton whose presence enables it, `feature_b_enabled` is a separate boolean and the API requires `RequiredField` even when A is disabled. Only a policy change calls this helper.

```go
func expandPolicy(input []any) *azuretype.Policy {
    var enableA, enableB bool
    if len(input) > 0 && input[0] != nil {
        raw := input[0].(map[string]any)
        if value := raw["feature_a"]; value != nil {
            blocks := value.([]any)
            enableA = len(blocks) > 0 && blocks[0] != nil
        }
        if value := raw["feature_b_enabled"]; value != nil {
            enableB = value.(bool)
        }
    }

    return &azuretype.Policy{
        FeatureA: &azuretype.FeatureA{
            Enabled:       pointer.To(enableA),
            RequiredField: pointer.To(azuretype.DefaultValue),
        },
        FeatureB: &azuretype.FeatureB{
            Enabled: pointer.To(enableB),
        },
    }
}
```

Removing A with B still enabled sends `false, true`. Removing the entire policy sends `false, false`, not an omitted policy.

<!-- Contract Rule References -->

[IMPL-SCHEMA-001]: ../../rules/implementation/IMPL-SCHEMA-001.md#impl-schema-001

<!-- Internal Section Anchors -->

[azure-raw-config]: #azure-raw-config

<!-- Cross-Document Section Anchors -->

[azure-patch]: ./azure-patterns.md#azure-patch
[azure-update-method]: ./azure-patterns.md#azure-update-method
[impl-create-presence]: ./implementation-create.md#impl-create-presence
[impl-diff]: ./implementation-diff.md#impl-diff
[impl-untyped-resource]: ./implementation-guide.md#impl-untyped-resource

<!-- External Sources and Examples -->

[raw-config-wrappers]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/sdk/raw_config.go

<!-- AZURE-CONFIG-EOF -->
