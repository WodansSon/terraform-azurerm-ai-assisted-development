# Azure-Specific Implementation Patterns


This companion illustrates the [implementation contract](../../contracts/implementation.md).

When selected, read this guide to EOF and verify `AZURE-PATTERNS-EOF` as the final marker. Stop if either check fails.

Use this guide for Azure-specific implementation patterns such as PATCH behavior, CustomizeDiff patterns, and Azure SDK integration heuristics.
If this guide conflicts with the implementation contract, follow the contract and update this guide to re-align.


## PATCH Operations

<a name="azure-update-method"></a>

### Choosing the update method

Apply [IMPL-PATCH-002] to the operation and properties in the target API version. The [typed PUT example][impl-typed-crud] changes the retrieved object rather than constructing a replacement from configuration alone.

| Illustrative API behavior | Update decision |
| --- | --- |
| PUT and PATCH both support the changed fields | Use PUT. The existence of `UpdateThenPoll` does not make PUT a review concern. |
| PUT updates tags but ignores `mode`; only PATCH can set and reset `mode` | Use the independent writes below. |
| Only PATCH is available, but removing an optional value needs JSON `null` and the client omits it | A comment cannot fix the missing clear operation. Establish a supported way to send the reset before claiming removal works. |

**Property-specific PATCH.** In the second case, prepare the [checked writable PUT model][impl-update-payload] `payload` only for a tags change. It has no `mode` field. This example assumes the API accepts `{}` to clear tags and `""` to reset `mode` when removed from configuration. The PATCH model uses `*string` with `omitempty`.

```go
d := metadata.ResourceData
if d.HasChange("tags") {
    tags := model.Tags
    if tags == nil {
        tags = map[string]string{}
    }
    payload.Tags = &tags
    if err := client.CreateOrUpdateThenPoll(ctx, *id, payload); err != nil {
        return fmt.Errorf("updating tags for %s: %+v", id, err)
    }
}
if d.HasChange("mode") {
    patch := serviceapi.ItemPatch{Mode: pointer.To(model.Mode)}
    // PUT ignores mode, including its reset.
    if err := client.UpdateThenPoll(ctx, *id, patch); err != nil {
        return fmt.Errorf("updating `mode` for %s: %+v", id, err)
    }
}
```

Changing tags and removing `mode` sends the PUT first, then `{"mode":""}` only after success. A tags-only edit sends no PATCH. A mode-only edit sends no PUT.

<a name="azure-patch"></a>

### PATCH Operation Pattern

Suppose an endpoint offers only PATCH for updates, retains an omitted policy and accepts `enabled: false` without a mode to disable it ([IMPL-PATCH-001]). This untyped Update fragment assumes an optional `TypeList` block with `MaxItems: 1` and a required string `mode`. The illustrative SDK uses optional pointers with `omitempty`.

```go
// This endpoint has no PUT for updates and retains an omitted policy.
if d.HasChange("policy") {
    blocks := d.Get("policy").([]any)
    policy := &serviceapi.Policy{Enabled: pointer.To(false)}
    if len(blocks) > 0 && blocks[0] != nil {
        block := blocks[0].(map[string]any)
        policy.Enabled = pointer.To(true)
        policy.Mode = pointer.To(block["mode"].(string))
    }
    patch.Policy = policy
}
```

| Planned change | Policy in the serialized request |
| --- | --- |
| Only an unrelated field changes | No `policy` key |
| Add or change the block with `mode = "active"` | `{"policy":{"enabled":true,"mode":"active"}}` |
| Remove the block | `{"policy":{"enabled":false}}` |

Check the generated client's HTTP method, JSON tags and any custom marshaler for the target API version. With standard JSON encoding, a `nil` pointer with `omitempty` omits the key rather than sending `null`. Inspect the removal request, refresh and plan again: the old policy should not reappear. Other endpoints may need a different clear value.

---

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

## Schema Flattening

<a name="azure-flatten-example"></a>

### Choosing the Terraform shape

**One setting:** Under [IMPL-SCHEMA-011], if the only input in a new `compression` object is `enabled`, expose `compression_enabled` on the enclosing resource or block. For example, when omission and `false` both disable compression:

```go
"compression_enabled": {
    Type:     pluginsdk.TypeBool,
    Optional: true,
    Default:  false,
},
```

For `compression_enabled = false`, send an explicit disable on Update, not an omitted property that leaves compression enabled. The illustrative API represents a disabled setting as either a missing object or a false flag on Read:

```go
func expandCompression(enabled bool) *Compression {
	return &Compression{Enabled: pointer.To(enabled)}
}

func flattenCompression(input *Compression) bool {
	return input != nil && pointer.From(input.Enabled)
}
```

Set `request.Compression = expandCompression(model.CompressionEnabled)` on Create and on a changed flag. Assign `model.CompressionEnabled = flattenCompression(response.Compression)` even when the response omits the object.

**Confirmed expansion:** If the service team has confirmed a second setting, use this shape instead. The comment records what was confirmed, not a guess about future API versions.

```go
// The service team confirmed that compression level will join enabled in this block.
"compression": {
    Type:     pluginsdk.TypeList,
    Optional: true,
    MaxItems: 1,
    Elem: &pluginsdk.Resource{
        Schema: map[string]*pluginsdk.Schema{
            "enabled": {
                Type:     pluginsdk.TypeBool,
                Required: true,
            },
        },
    },
},
```

**One collection:** Suppose the policy is enabled exactly when it has rules. The outer `policy` block below is redundant, not the repeated `rule` blocks.

```hcl
resource "azurerm_example" "example" {
  name = "example"

  policy {
    enabled = true

    rule {
      name = "first"
    }

    rule {
      name = "second"
    }
  }
}
```

**Expose the same two rules directly:**

```hcl
resource "azurerm_example" "example" {
  name = "example"

  policy_rule {
    name = "first"
  }

  policy_rule {
    name = "second"
  }
}
```

**Independent settings:** Change only `enabled` to `false` in the first configuration. Both rules must survive. In this [existing block][independent-schema], the [expander][independent-expand] writes disabled state and still maps every rule. The [flattener][independent-flatten] returns no block for a missing parent, but restores the switch and rules independently for [Read][independent-read]. Deriving the switch from the rule count would turn the policy back on.

<a name="azure-flatten"></a>

### Implementation Pattern for Schema Flattening

For an existing schema, first assess [configuration and state compatibility][migration-matrix]. A simpler configuration is not a reason to remove a supported block in a minor release.

In a separate, real provider example, trace `log_scrubbing_rule` through the following steps:

- **Schema:** The [rule set][log-scrubbing-schema] has `MaxItems: 3` and validates `match_variable` against an SDK enum. Neither the limit nor the enum follows from flattening ([IMPL-SCHEMA-004], [IMPL-SCHEMA-009]).
- **Update:** The [change check][log-scrubbing-update] converts the changed `*pluginsdk.Set` with `.List()`. For an empty set, the [expander][log-scrubbing-expander] builds a wrapper with `State` set to `Disabled`, not a boolean or an omitted wrapper.
- **Read:** The [flatten helper][log-scrubbing-flattener] returns no rules for a missing or disabled wrapper and includes only enabled entries otherwise. Verify that this mapping preserves the target service's user-configurable values before reusing it.

---

<a name="azure-sku"></a>

## SKU request and Read mappings

These fragments match the [four schemas and Terraform configurations][schema-sku] under [IMPL-SCHEMA-015]. They use illustrative SDK types. The write fragments run after a successful `metadata.Decode(&model)`. Read uses the checked GET result `remote` and a fresh `state` before `return metadata.Encode(&state)`. Only SKU fields are shown.

### Fixed SKU

Create supplies both required members. Read has no Terraform SKU field to populate.

```go
payload.Sku = &serviceapi.Sku{
    Name: "Standard",
    Tier: "Standard",
}
```

### One configurable plan

```go
type PlanModel struct {
    Sku       string `tfschema:"sku"`
    SkuFamily string `tfschema:"sku_family"`
}
```

Create sends the name only. The service determines the family.

```go
payload.Sku = &serviceapi.Sku{Name: model.Sku}
```

Read requires the name. Here a missing optional family means the service no longer reports it.

```go
if remote.Sku == nil || remote.Sku.Name == "" {
    return errors.New("reading `sku`: missing name")
}
state.Sku = remote.Sku.Name
state.SkuFamily = pointer.From(remote.Sku.Family)
```

**One choice writes two fields.** In a different service, a [single `sku` argument][sku-choice-schema] selects `Basic`, `Standard` or `Premium`. The tier follows the name, so it is not a second input. Both [Create][sku-choice-create] and a [planned SKU change][sku-choice-update] use this mapping:

```go
payload.Sku = &serviceapi.Sku{
    Name: model.Sku,
    Tier: model.Sku,
}
```

Choosing `Standard` produces the same request fields as the fixed SKU above. Changing to `Premium` must send `{"name":"Premium","tier":"Premium"}` in `sku`. Check both serialized fields: [Read][sku-choice-read] restores `sku` from the returned tier here, so a clean plan can hide a stale name. Unlike the derived tier, a capacity the user can change independently counts as another input even when it has a default.

### Independently configurable name and capacity

The required singleton decodes to a slice. This service returns both values even when capacity was defaulted. A missing response member is not evidence of the default.

```go
type PoolModel struct {
    Sku []SkuModel `tfschema:"sku"`
}

type SkuModel struct {
    Name     string `tfschema:"name"`
    Capacity int64  `tfschema:"capacity"`
}

func expandSku(input []SkuModel) (*serviceapi.Sku, error) {
    if len(input) != 1 {
        return nil, errors.New("expanding `sku`: expected one block")
    }
    return &serviceapi.Sku{
        Name:     input[0].Name,
        Capacity: pointer.To(input[0].Capacity),
    }, nil
}

func flattenSku(input *serviceapi.Sku) ([]SkuModel, error) {
    if input == nil || input.Name == "" || input.Capacity == nil {
        return nil, errors.New("reading `sku`: missing name or capacity")
    }
    return []SkuModel{{
        Name:     input.Name,
        Capacity: pointer.From(input.Capacity),
    }}, nil
}
```

Create and a [selected SKU update][azure-update-method] use the same expander. Here the two fields make up the entire writable SKU.

```go
sku, err := expandSku(model.Sku)
if err != nil {
    return err
}
payload.Sku = sku
```

Read and a List item with the same response shape share the flattener:

```go
sku, err := flattenSku(remote.Sku)
if err != nil {
    return err
}
state.Sku = sku
```

### Compatibility exception

In the existing resource, the two fields occupy separate public paths. The SDK object does not require changing those paths.

```go
type ExtendedModel struct {
    Sku      string `tfschema:"sku"`
    Capacity int64  `tfschema:"capacity"`
}
```

Create uses the decoded capacity, including the verified default of `1` for old configurations:

```go
payload.Sku = &serviceapi.Sku{
    Name:     model.Sku,
    Capacity: pointer.To(model.Capacity),
}
```

Read writes both top-level values:

```go
if remote.Sku == nil || remote.Sku.Name == "" || remote.Sku.Capacity == nil {
    return errors.New("reading `sku`: missing name or capacity")
}
state.Sku = remote.Sku.Name
state.Capacity = pointer.From(remote.Sku.Capacity)
```

---

## "None" Value Pattern

For [IMPL-SCHEMA-008], see the schema examples for [configurable arguments and computed outputs][schema-none] and [independent settings in a nested block][schema-none-conversion].

---

## Security Patterns

### Credential and Secret Management

**Never Log Sensitive Information:**
```go
// GOOD - Report the condition without the credential value
if credentialNearExpiry {
    metadata.Logger.Warn("the configured credential is nearing expiry")
}

// FORBIDDEN - Sensitive data in logs
log.Printf("[DEBUG] Connection string: %s", connectionString) // Never log connection strings
metadata.Logger.Warnf("Client secret: %s", clientSecret)      // Never log secrets
log.Printf("[DEBUG] SAS token: %s", sasToken)                 // Never log tokens
```

For acceptance tests, distinguish [global settings from optional test prerequisites][security-environment]. The runner supplies the global check; individual resources do not need a second credential validator.

<a name="azure-validation"></a>

### Input Validation and Sanitization

Use the service's existing validator when it matches the argument ([IMPL-SCHEMA-003] and [IMPL-SCHEMA-005]). For example, the [storage account name validator][storage-name-validator] accepts 3 to 24 lowercase ASCII letters or digits. Its [boundary tests][storage-name-tests] accept `abc` and reject `ab` and `ABC`.

In that service's schema, use `ValidateFunc: validate.StorageAccountName`. This checks syntax, not name availability. Do not generalize the limits to other services or invent a reserved-name list.

---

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

## Related Specialized Guidance (On-Demand)

### **Schema & Structure**
- **Schema Patterns**: [schema-patterns.md](./schema-patterns.md) - Azure schema design, validation patterns

### **Quality & Evolution**
- **Code Clarity**: [code-clarity-enforcement.md](./code-clarity-enforcement.md) - Code quality standards
- **Migration Guide**: [migration-guide.md](./migration-guide.md) - Azure API evolution patterns

---

<!-- Contract Rule References -->

[IMPL-PATCH-001]: ../../rules/implementation/IMPL-PATCH-001.md#impl-patch-001
[IMPL-PATCH-002]: ../../rules/implementation/IMPL-PATCH-002.md#impl-patch-002
[IMPL-SCHEMA-001]: ../../rules/implementation/IMPL-SCHEMA-001.md#impl-schema-001
[IMPL-SCHEMA-003]: ../../rules/implementation/IMPL-SCHEMA-003.md#impl-schema-003
[IMPL-SCHEMA-004]: ../../rules/implementation/IMPL-SCHEMA-004.md#impl-schema-004
[IMPL-SCHEMA-005]: ../../rules/implementation/IMPL-SCHEMA-005.md#impl-schema-005
[IMPL-SCHEMA-008]: ../../rules/implementation/IMPL-SCHEMA-008.md#impl-schema-008
[IMPL-SCHEMA-009]: ../../rules/implementation/IMPL-SCHEMA-009.md#impl-schema-009
[IMPL-SCHEMA-011]: ../../rules/implementation/IMPL-SCHEMA-011.md#impl-schema-011
[IMPL-SCHEMA-013]: ../../rules/implementation/IMPL-SCHEMA-013.md#impl-schema-013
[IMPL-SCHEMA-015]: ../../rules/implementation/IMPL-SCHEMA-015.md#impl-schema-015
[IMPL-SCHEMA-020]: ../../rules/implementation/IMPL-SCHEMA-020.md#impl-schema-020

<!-- Internal Section Anchors -->

[azure-patch]: #azure-patch
[azure-raw-config]: #azure-raw-config
[azure-unknown-values]: #azure-unknown-values
[azure-update-method]: #azure-update-method

<!-- Cross-Document Section Anchors -->

[impl-create-presence]: ./implementation-guide.md#impl-create-presence
[impl-diff]: ./implementation-guide.md#impl-diff
[impl-diff-imports]: ./implementation-guide.md#impl-diff-imports
[impl-replacement]: ./implementation-guide.md#impl-replacement
[impl-typed-crud]: ./implementation-guide.md#impl-typed-crud
[impl-untyped-resource]: ./implementation-guide.md#impl-untyped-resource
[impl-update-payload]: ./implementation-guide.md#impl-update-payload
[migration-matrix]: ./migration-guide.md#migration-matrix
[schema-none]: ./schema-patterns.md#schema-none
[schema-none-conversion]: ./schema-patterns.md#schema-none-conversion
[schema-optional-computed]: ./schema-patterns.md#schema-optional-computed
[schema-sku]: ./schema-patterns.md#schema-sku
[security-environment]: ./security-compliance.md#security-environment

<!-- External Sources and Examples -->

[edge-zone-plans]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/network/resources/public_ip_prefix/resource_test.go#L291-L327
[edge-zone-suppression]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/network/resources/public_ip_prefix/r_schema.go#L86-L107
[independent-expand]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/cdn/resources/cdn_frontdoor_firewall_policy/r_expand.go#L249-L321
[independent-flatten]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/cdn/resources/cdn_frontdoor_firewall_policy/r_flatten.go#L161-L191
[independent-read]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/cdn/resources/cdn_frontdoor_firewall_policy/r_read.go#L78-L80
[independent-schema]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/cdn/resources/cdn_frontdoor_firewall_policy/r_schema.go#L410-L459
[log-scrubbing-expander]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/cdn/resources/cdn_frontdoor_profile/r_create.go
[log-scrubbing-flattener]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/cdn/resources/cdn_frontdoor_profile/r_read.go
[log-scrubbing-schema]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/cdn/resources/cdn_frontdoor_profile/r_schema.go
[log-scrubbing-update]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/cdn/resources/cdn_frontdoor_profile/r_update.go
[raw-config-wrappers]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/sdk/raw_config.go
[sku-choice-create]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/containers/resources/container_registry/r_create.go#L80-L85
[sku-choice-read]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/containers/resources/container_registry/r_read.go#L51-L63
[sku-choice-schema]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/containers/resources/container_registry/r_schema.go#L29-L38
[sku-choice-update]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/containers/resources/container_registry/r_read.go#L155-L171
[storage-name-tests]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/storage/validate/storage_account_name_test.go
[storage-name-validator]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/storage/validate/storage_account_name.go

<!-- AZURE-PATTERNS-EOF -->
