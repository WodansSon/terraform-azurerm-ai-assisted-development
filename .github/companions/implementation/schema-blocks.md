# Capabilities, block presence and grouping

This companion illustrates the [implementation contract](../../contracts/implementation.md).

When selected, read this guide to EOF and verify `SCHEMA-BLOCKS-EOF` as the final marker. Stop if either check fails.

<a name="schema-capabilities"></a>

### Block presence and capability checks

Apply [IMPL-SCHEMA-010] at each level. Here `advanced_security` is optional and both switches may coexist.

```go
"advanced_security": {
    Type:     pluginsdk.TypeList,
    Optional: true,
    MaxItems: 1,
    Elem: &pluginsdk.Resource{
        Schema: map[string]*pluginsdk.Schema{
            "assessment_enabled": {
                Type:         pluginsdk.TypeBool,
                Optional:     true,
                Default:      false,
                AtLeastOneOf: []string{"advanced_security.0.assessment_enabled", "advanced_security.0.detection_enabled"},
            },
            "detection_enabled": {
                Type:         pluginsdk.TypeBool,
                Optional:     true,
                Default:      false,
                AtLeastOneOf: []string{"advanced_security.0.assessment_enabled", "advanced_security.0.detection_enabled"},
            },
        },
    },
},
```

**Required singleton:** If `advanced_security` is required, replace `Optional: true` with `Required: true` on the parent only. Keep `MaxItems: 1` and the same `AtLeastOneOf` group on both optional switches. The block count cannot tell whether the practitioner configured a switch. An explicit `false` counts; a default does not.

| Configuration | Optional parent | Required parent |
| --- | --- | --- |
| Block omitted | Accept | Reject |
| `advanced_security {}` | Reject | Reject |
| `advanced_security { assessment_enabled = false }` | Accept | Accept |
| Both switches configured with compatible values | Accept | Accept |

**Capability checks:** Suppose required `tier` is `Basic` or `Premium`. Only `Premium` supports detection and the conditional `Managed` choice from the [enum example][schema-enums]. In this variant use `validation.StringInSlice(serviceapi.PossibleValuesForMode(), false)` for required `target_mode` because all three values are writable. Assessment and explicit `false` are valid on either tier.

```hcl
tier        = "Basic"
target_mode = "Manual"
advanced_security {
  assessment_enabled = true
  detection_enabled  = false
}
```

Use `validateCapabilities` in place of `validateExampleConfig` in either [callback][impl-diff]. Check the resulting combination even on a tier-only change. Here only `true` matters, so a missing or unresolved switch cannot prove a violation. Do not defer a known invalid mode because the switch is unknown, or vice versa.

```go
func validateCapabilities(diff *pluginsdk.ResourceDiff) error {
	if !diff.NewValueKnown("tier") {
		return nil
	}
	const key = "advanced_security.0.detection_enabled"
	detection := diff.NewValueKnown(key) && diff.Get(key) == true
	managed := diff.NewValueKnown("target_mode") && diff.Get("target_mode") == "Managed"
	return checkTier(diff.Get("tier").(string), detection, managed)
}

func checkTier(tier string, detection, managed bool) error {
	if tier != "Premium" {
		if detection {
			return errors.New("`advanced_security.0.detection_enabled` requires `Premium` when true")
		}
		if managed {
			return errors.New("`target_mode` cannot be `Managed` outside `Premium`")
		}
	}
	return nil
}
```

Recheck resolved values before either write. For an illustrative request with a nullable security object, pass the decoded singleton slice and propagate the error before submission:

```go
func expandSecurity(tier, mode string, blocks []SecurityModel) (*Security, error) {
	if err := checkTier(tier, len(blocks) != 0 && blocks[0].DetectionEnabled, mode == "Managed"); err != nil {
		return nil, err
	}
	if len(blocks) == 0 {
		return nil, nil
	}
	return &Security{
		Assessment: pointer.To(blocks[0].AssessmentEnabled),
		Detection:  pointer.To(blocks[0].DetectionEnabled),
	}, nil
}
```

Disabling detection while downgrading is valid. Never silently turn it off. If the API forbids sending the property even as `false`, that is a different constraint.

<a name="schema-grouping"></a>

#### Grouping related settings

Suppose the Portal shows diagnostic logs, metrics and audit logging on one tab. On a large new resource, alphabetical ordering would scatter the diagnostic switches. Under [IMPL-SCHEMA-015], group logs and metrics under `monitoring` because one switch controls both. Keep `audit_logging_enabled` at the top level: it records changes to the resource even when monitoring is absent. Here audit logging defaults to off.

```hcl
audit_logging_enabled = true

monitoring {
  enabled = true

  logs {
    read_enabled = true
  }

  metrics {
    latency_enabled = true
  }
}
```

Removing the entire `monitoring` block leaves a valid audit-only configuration. Nesting the audit switch would force users to configure unrelated monitoring settings. Conversely, if `latency_metrics_enabled` already shipped at the top level, keep that path rather than moving it into `monitoring.metrics` for consistency.

**Nested singletons:** Here `monitoring.enabled` is required when `monitoring` is present. The optional `logs` and `metrics` blocks each need their own group. Each `.0` crosses a `TypeList` with `MaxItems: 1`. These paths do not work through sets or repeated blocks.

```go
"audit_logging_enabled": {
    Type:     pluginsdk.TypeBool,
    Optional: true,
    Default:  false,
},
"monitoring": {
    Type:     pluginsdk.TypeList,
    Optional: true,
    MaxItems: 1,
    Elem: &pluginsdk.Resource{
        Schema: map[string]*pluginsdk.Schema{
            "enabled": {
                Type:     pluginsdk.TypeBool,
                Required: true,
            },
            "logs": {
                Type:     pluginsdk.TypeList,
                Optional: true,
                MaxItems: 1,
                Elem: &pluginsdk.Resource{
                    Schema: map[string]*pluginsdk.Schema{
                        "read_enabled": {
                            Type:         pluginsdk.TypeBool,
                            Optional:     true,
                            Default:      false,
                            AtLeastOneOf: []string{"monitoring.0.logs.0.read_enabled", "monitoring.0.logs.0.write_enabled"},
                        },
                        "write_enabled": {
                            Type:         pluginsdk.TypeBool,
                            Optional:     true,
                            Default:      false,
                            AtLeastOneOf: []string{"monitoring.0.logs.0.read_enabled", "monitoring.0.logs.0.write_enabled"},
                        },
                    },
                },
            },
            "metrics": {
                Type:     pluginsdk.TypeList,
                Optional: true,
                MaxItems: 1,
                Elem: &pluginsdk.Resource{
                    Schema: map[string]*pluginsdk.Schema{
                        "latency_enabled": {
                            Type:         pluginsdk.TypeBool,
                            Optional:     true,
                            Default:      false,
                            AtLeastOneOf: []string{"monitoring.0.metrics.0.latency_enabled", "monitoring.0.metrics.0.request_count_enabled"},
                        },
                        "request_count_enabled": {
                            Type:         pluginsdk.TypeBool,
                            Optional:     true,
                            Default:      false,
                            AtLeastOneOf: []string{"monitoring.0.metrics.0.latency_enabled", "monitoring.0.metrics.0.request_count_enabled"},
                        },
                    },
                },
            },
        },
    },
},
```

`monitoring { enabled = false }` is not empty. Adding `logs {}` makes it invalid even if `metrics` is configured. `ExactlyOneOf` would incorrectly prohibit two switches in the same child. An unknown value inside `monitoring` can defer SDK validation of the whole list. With known inputs, the same schema rejects `logs {}`. Deferral alone is not a missing check or a reason to duplicate it in `CustomizeDiff`.

**Request and state:** The schema does not establish the service's parent-child behavior. Compare these cases against the [default mapping example][schema-none-conversion] and the actual writable API model:

| Transition | Evidence to check |
| --- | --- |
| Omit `monitoring` on Create | Does the operation accept absence, require an explicit disabled object, or inherit a setting? |
| Disable the parent with configured children | If the API retains their settings, preserve those selections through expansion and Read. If it forbids them, validate the combination instead of dropping them. |
| Remove only `logs` | Apply the verified reset to `logs` without resetting `metrics`. Preserve unrelated settings on the retrieved object. |
| Remove the parent | Verify how the request clears prior settings and how Read represents the result. Compare the serialized request, refreshed state, and next plan under [IMPL-PATCH-001] and [IMPL-PATCH-002]. |

#### Exclusive and repeated blocks

**Exclusive singleton:** Suppose an optional `limit` takes either a non-negative count or a percentage from 0 to 100. Omission is valid, `limit { count = 0 }` is valid, and supplying neither or both inside the block is invalid.

```go
"limit": {
    Type:     pluginsdk.TypeList,
    Optional: true,
    MaxItems: 1,
    Elem: &pluginsdk.Resource{
        Schema: map[string]*pluginsdk.Schema{
            "count": {
                Type:         pluginsdk.TypeInt,
                Optional:     true,
                ExactlyOneOf: []string{"limit.0.count", "limit.0.percentage"},
                ValidateFunc: validation.IntAtLeast(0),
            },
            "percentage": {
                Type:         pluginsdk.TypeInt,
                Optional:     true,
                ExactlyOneOf: []string{"limit.0.count", "limit.0.percentage"},
                ValidateFunc: validation.IntBetween(0, 100),
            },
        },
    },
},
```

**Repeated blocks:** A managed resource accepts zero or more `rule` blocks. Each must configure `enabled`, `priority` or both. A `.0` path cannot cross this repeated list. Return the result of `validateRuleBlocks(metadata.ResourceDiff)` from typed [CustomizeDiff][impl-diff], or pass `diff` in an untyped callback. Check raw configuration before defaults under [IMPL-SCHEMA-013].

```go
func validateRuleBlocks(diff *pluginsdk.ResourceDiff) error {
	raw := diff.GetRawConfig()
	if !raw.IsKnown() || raw.IsNull() {
		return nil
	}
	rules := raw.GetAttr("rule")
	if !rules.IsKnown() || rules.IsNull() {
		return nil
	}
	for i, rule := range rules.AsValueSlice() {
		if !rule.IsKnown() || rule.IsNull() {
			continue
		}
		enabled, priority := rule.GetAttr("enabled"), rule.GetAttr("priority")
		if !enabled.IsKnown() || !priority.IsKnown() {
			continue
		}
		if enabled.IsNull() && priority.IsNull() {
			return fmt.Errorf("at least one of `enabled` or `priority` must be set in `rule.%d`", i)
		}
	}
	return nil
}
```

`enabled = false` and `priority = 0` each suffice. An unknown first rule does not hide an empty `rule.1`. Checking `MinItems` or returning early on `!rules.IsWhollyKnown()` would miss that error.

<a name="schema-boundary"></a>

### Inline Versus Separate Resource Decision

Under [IMPL-WF-009], compare what the user needs to manage. These examples assume the stated API behavior, not a naming convention.

| Verified behavior | Proposed Terraform shape |
| --- | --- |
| The parent selects a destination on creation. It has one destination, no independent attachment and no separate permissions. | Keep `destination_id` on the parent. Group related delivery settings in a `delivery` block if needed. |
| A named destination has its own lifecycle and other parents can use it. | Manage the destination as a separate resource. Referencing it does not itself warrant an association. |
| An operator can grant or revoke one destination binding without managing either endpoint. The binding has its own API. | Give each binding a separate association with `parent_id` and `destination_id`. Protect and read the binding, not the destination. |
| A separate team exclusively manages individual memberships through a shared parent API. | Configure `parent_id` and `member_key` on the association. Omit `member_keys` from the parent schema and [preserve the current list on parent writes][impl-associations]. |

**Read-only visibility.** If users need the current memberships as a parent output, `member_keys` can be `Computed` only. `Optional` with `Computed` still lets users configure the list and would compete with the exclusive owner.

**Coordinated detachment.** Suppose each publisher must supply its destinations on Create. A destination cannot be deleted while any publisher refers to it. The existing design uses one association per destination to verify the listed links and detach them before destruction. These are excerpts from the same configuration:

```hcl
resource "azurerm_example_publisher" "primary" {
  destination_ids = [azurerm_example_destination.target.id]
}

resource "azurerm_example_destination_association" "target" {
  destination_id = azurerm_example_destination.target.id
  publisher_ids  = [azurerm_example_publisher.primary.id]
}
```

The references put the association after both endpoints on creation and before them on destruction. The publisher establishes the link; the association does not attach it again. Removing only the association while the publisher still requests the destination can plan a reattachment. This is not a template for giving two resources independent control of the same list.

<!-- Contract Rule References -->

[IMPL-PATCH-001]: ../../rules/implementation/IMPL-PATCH-001.md#impl-patch-001
[IMPL-PATCH-002]: ../../rules/implementation/IMPL-PATCH-002.md#impl-patch-002
[IMPL-SCHEMA-010]: ../../rules/implementation/IMPL-SCHEMA-010.md#impl-schema-010
[IMPL-SCHEMA-013]: ../../rules/implementation/IMPL-SCHEMA-013.md#impl-schema-013
[IMPL-SCHEMA-015]: ../../rules/implementation/IMPL-SCHEMA-015.md#impl-schema-015
[IMPL-WF-009]: ../../rules/implementation/IMPL-WF-009.md#impl-wf-009

<!-- Cross-Document Section Anchors -->

[impl-associations]: ./implementation-associations.md#impl-associations
[impl-diff]: ./implementation-diff.md#impl-diff
[schema-enums]: ./schema-validation.md#schema-enums
[schema-none-conversion]: ./schema-defaults.md#schema-none-conversion

<!-- SCHEMA-BLOCKS-EOF -->
