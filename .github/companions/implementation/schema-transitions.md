# Feature gates and next-major transitions

This companion illustrates the [implementation contract](../../contracts/implementation.md).

When selected, read this guide to EOF and verify `SCHEMA-TRANSITIONS-EOF` as the final marker. Stop if either check fails.

<a name="schema-feature-flags"></a>

### SixPointOh Feature Flag Patterns

**One setting, two Terraform names.** Start with the [optional boolean schema][api-boolean-rename] under [IMPL-SCHEMA-019]. The same entries belong in typed `Arguments()` or an existing untyped resource's `Schema`. In 5.x both names are `Optional` and `Computed`, with reciprocal conflicts. In 6.0 only `scaling_enabled` remains, defaulting to `false`. This is a name-only change, not two Azure properties.

In this example omission on Create means `false` in both modes. During a 5.x update, omission of both names retains the existing setting. Verify those assumptions for the target. Use the checkout's [release flag][major-release-flag] only with disposable test state. `ARM_SIXPOINTZERO_BETA=true` can irreversibly change state; never enable it in production.

**Write the configured value.** In Create and Update, the [configuration check][explicitly-null-config] distinguishes a configured legacy `false` from an omitted argument. An alias populated by Read is not evidence of configuration. These are apply-time fragments for known inputs, not plan checks or complete callbacks.

For an existing untyped implementation, use the registered callback's `d`:

```go
func expandScalingEnabled(d *pluginsdk.ResourceData) bool {
    if !features.SixPointOh() && !pluginsdk.IsExplicitlyNullInConfig(d, "enable_scaling") {
        return d.Get("enable_scaling").(bool)
    }
    return d.Get("scaling_enabled").(bool)
}
```

For a typed resource, after a successful `metadata.Decode(&model)`, use `model.scalingEnabled(metadata.ResourceData)`. These are the relevant fields of the existing model:

```go
type ExampleItemModel struct {
    ScalingEnabled bool `tfschema:"scaling_enabled"`
    EnableScaling  bool `tfschema:"enable_scaling,removedInNextMajorVersion"`
}

func (m ExampleItemModel) scalingEnabled(d *pluginsdk.ResourceData) bool {
    if !features.SixPointOh() && !pluginsdk.IsExplicitlyNullInConfig(d, "enable_scaling") {
        return m.EnableScaling
    }
    return m.ScalingEnabled
}
```

Use the appropriate selector on Create and reuse it on Update. For a writable `*bool` property, assign `pointer.To(enabled)` even when `enabled` is `false`. On Update, change that property on the retrieved model only when the setting changes. Check both keys while both exist:

```go
changed := d.HasChange("scaling_enabled") || (!features.SixPointOh() && d.HasChange("enable_scaling"))
```

For example, after refresh both aliases might hold `true`. If the practitioner now sets `enable_scaling = false`, the unchanged replacement value must not mask that update. The reverse applies when changing the replacement. Check removal separately: the 6.0 default can produce a change that the 5.x computed fields did not.

**Read and import.** After handling lookup errors and checking the response model, map the returned boolean to both supported names, regardless of which name was configured. Import has no configuration to select from. For an untyped resource:

```go
func setScalingEnabled(d *pluginsdk.ResourceData, enabled bool) error {
    if err := d.Set("scaling_enabled", enabled); err != nil {
        return fmt.Errorf("setting `scaling_enabled`: %+v", err)
    }
    if !features.SixPointOh() {
        if err := d.Set("enable_scaling", enabled); err != nil {
            return fmt.Errorf("setting `enable_scaling`: %+v", err)
        }
    }
    return nil
}
```

For a typed resource, populate the existing state model before returning `metadata.Encode(&state)`:

```go
state.ScalingEnabled = enabled
if !features.SixPointOh() {
    state.EnableScaling = enabled
}
```

The [encoder][resource-encoder] skips the tagged field in 6.0. The tag neither selects the write value nor [upgrades stored state][migration-state]. If the new argument also changes type or supports additional choices, verify the conversion in each direction rather than copying this boolean mapping.

**Keep the test running.** Under [TEST-PATTERN-014], ordinary configurations use `scaling_enabled` in both modes. Here the existing `complete` builder is the one compatibility configuration. The fictional resource requires only `name` and has one optional setting.

```go
func (r ExampleItemResource) complete(data acceptance.TestData) string {
    if !features.SixPointOh() {
        return r.scalingConfig(data, "enable_scaling", true)
    }
    return r.scalingConfig(data, "scaling_enabled", true)
}

func (r ExampleItemResource) scalingConfig(data acceptance.TestData, key string, enabled bool) string {
    return fmt.Sprintf(`
provider "azurerm" {
  features {}
}

resource "azurerm_example_item" "test" {
  name = "acctest-%d"

  %s = %t
}
`, data.RandomInteger, key, enabled)
}
```

| Existing scenario | 5.x | 6.0 |
| --- | --- | --- |
| `complete(data)` | `enable_scaling = true` | `scaling_enabled = true` |
| Ordinary update using `scalingConfig(data, "scaling_enabled", enabled)` | `true` to `false` | `true` to `false` |

Keep the existence and import checks on successful applies ([TEST-PATTERN-002]). Check the expected `scaling_enabled` value in both modes: refresh and import could agree on the wrong default. A skip for a removed resource is not a substitute for testing a supported replacement. See [how to document the rename][api-rename-notice].

### Advanced Schema Validation Patterns

See [non-empty optional blocks][schema-capabilities], [singleton flattening][azure-flatten] and [nested raw values][azure-unknown-values]. The schema gives a block its type, but cannot tell you that its elements or their values are known during planning.

<!-- Contract Rule References -->

[IMPL-SCHEMA-019]: ../../rules/implementation/IMPL-SCHEMA-019.md#impl-schema-019
[TEST-PATTERN-002]: ../../rules/testing/TEST-PATTERN-002.md#test-pattern-002
[TEST-PATTERN-014]: ../../rules/testing/TEST-PATTERN-014.md#test-pattern-014

<!-- Cross-Document Section Anchors -->

[api-boolean-rename]: ./api-evolution-patterns.md#api-boolean-rename
[api-rename-notice]: ./api-evolution-patterns.md#api-rename-notice
[azure-flatten]: ./azure-flatten.md#azure-flatten
[azure-unknown-values]: ./azure-diff.md#azure-unknown-values
[migration-state]: ./migration-guide.md#migration-state
[schema-capabilities]: ./schema-blocks.md#schema-capabilities

<!-- External Sources and Examples -->

[explicitly-null-config]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/tf/pluginsdk/explicitly_null_config.go
[major-release-flag]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/features/six_point_oh.go
[resource-encoder]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/sdk/resource_encode.go#L64

<!-- SCHEMA-TRANSITIONS-EOF -->
