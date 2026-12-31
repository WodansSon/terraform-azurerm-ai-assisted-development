# Choosing the Terraform shape and flattening state

This companion illustrates the [implementation contract](../../contracts/implementation.md).

When selected, read this guide to EOF and verify `AZURE-FLATTEN-EOF` as the final marker. Stop if either check fails.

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

<!-- Contract Rule References -->

[IMPL-SCHEMA-004]: ../../rules/implementation/IMPL-SCHEMA-004.md#impl-schema-004
[IMPL-SCHEMA-009]: ../../rules/implementation/IMPL-SCHEMA-009.md#impl-schema-009
[IMPL-SCHEMA-011]: ../../rules/implementation/IMPL-SCHEMA-011.md#impl-schema-011

<!-- Cross-Document Section Anchors -->

[migration-matrix]: ./migration-guide.md#migration-matrix

<!-- External Sources and Examples -->

[independent-expand]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/cdn/resources/cdn_frontdoor_firewall_policy/r_expand.go#L249-L321
[independent-flatten]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/cdn/resources/cdn_frontdoor_firewall_policy/r_flatten.go#L161-L191
[independent-read]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/cdn/resources/cdn_frontdoor_firewall_policy/r_read.go#L78-L80
[independent-schema]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/cdn/resources/cdn_frontdoor_firewall_policy/r_schema.go#L410-L459
[log-scrubbing-expander]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/cdn/resources/cdn_frontdoor_profile/r_create.go
[log-scrubbing-flattener]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/cdn/resources/cdn_frontdoor_profile/r_read.go
[log-scrubbing-schema]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/cdn/resources/cdn_frontdoor_profile/r_schema.go
[log-scrubbing-update]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/cdn/resources/cdn_frontdoor_profile/r_update.go

<!-- AZURE-FLATTEN-EOF -->
