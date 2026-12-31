# Cardinality, fixed settings, lists and sets

This companion illustrates the [implementation contract](../../contracts/implementation.md).

When selected, read this guide to EOF and verify `SCHEMA-COLLECTIONS-EOF` as the final marker. Stop if either check fails.

## Complex Schema Patterns

<a name="schema-cardinality"></a>

### Collection item limits

Under [IMPL-SCHEMA-009], suppose the service accepts an omitted `names` argument or exactly two non-empty strings in order. Omission is valid, but `[]`, one name and three names are not.

```go
"names": {
    Type:     pluginsdk.TypeList,
    Optional: true,
    MinItems: 2,
    MaxItems: 2,
    Elem: &pluginsdk.Schema{
        Type:         pluginsdk.TypeString,
        ValidateFunc: validation.StringIsNotEmpty,
    },
},
```

| Other verified cases | Schema settings |
| --- | --- |
| At least one name, no upper limit | `Required: true`, `MinItems: 1` |
| Zero to three rules | `Optional: true`, `MaxItems: 3` |
| Two to twelve blocks | `Required: true`, `MinItems: 2`, `MaxItems: 12` |
| One optional [configuration block][schema-capabilities] | `Optional: true`, `MaxItems: 1` |
| No verified limit | Leave both unset and identify any unresolved constraint. |
| A lookup reports the same names as a computed-only list | `Computed: true`, neither bound |
| An upgrader only decodes the previous list | Preserve its historical type and element shape without adding bounds. |

For optional repeated blocks with `MinItems: 2`, omission is valid. One known block fails provider validation even though Terraform Core sees a minimum of zero. An unknown count is not evidence of a violation.

<a name="schema-fixed-settings"></a>

### Fixed settings in an API list

Under [IMPL-SCHEMA-016], establish what identifies one setting before choosing the Terraform shape. An SDK slice alone establishes neither uniqueness nor precedence. If the evidence is insufficient, identify what is unknown under [IMPL-EVID-002] rather than assuming the first or last entry wins.

Suppose a new resource requires exactly one positive retention period in days for each of two states. The API accepts and returns the pair in either order. Repeated blocks could assign both 30 and 5 days to `Completed`. Instead, give each state one field:

```hcl
retention_policy {
  completed_retention_period_in_days   = 30
  in_progress_retention_period_in_days = 7
}
```

```go
"retention_policy": {
    Type:     pluginsdk.TypeList,
    Required: true,
    MinItems: 1,
    MaxItems: 1,
    Elem: &pluginsdk.Resource{
        Schema: map[string]*pluginsdk.Schema{
            "completed_retention_period_in_days": {
                Type:         pluginsdk.TypeInt,
                Required:     true,
                ValidateFunc: validation.IntAtLeast(1),
            },
            "in_progress_retention_period_in_days": {
                Type:         pluginsdk.TypeInt,
                Required:     true,
                ValidateFunc: validation.IntAtLeast(1),
            },
        },
    },
},
```

The typed resource model holds `RetentionPolicy []RetentionPolicyModel` tagged `tfschema:"retention_policy"`. Here `RetentionPeriod` represents the API element. Create and Update send both settings. Read reconstructs the block by state, not position. Propagate mapping errors before sending the request or writing state.

```go
type RetentionPolicyModel struct {
    CompletedDays  int64 `tfschema:"completed_retention_period_in_days"`
    InProgressDays int64 `tfschema:"in_progress_retention_period_in_days"`
}

type RetentionPeriod struct {
    State string
    Days  int64
}

func expandRetentionPolicy(input []RetentionPolicyModel) ([]RetentionPeriod, error) {
    if len(input) != 1 {
        return nil, fmt.Errorf("expected one `retention_policy` block, got %d", len(input))
    }
    return []RetentionPeriod{
        {State: "Completed", Days: input[0].CompletedDays},
        {State: "InProgress", Days: input[0].InProgressDays},
    }, nil
}

func flattenRetentionPolicy(input []RetentionPeriod) ([]RetentionPolicyModel, error) {
    days := make(map[string]int64, len(input))
    for _, period := range input {
        if _, exists := days[period.State]; exists {
            return nil, fmt.Errorf("reading `retention_policy`: duplicate state `%s`", period.State)
        }
        days[period.State] = period.Days
    }
    if len(days) != 2 || days["Completed"] < 1 || days["InProgress"] < 1 {
        return nil, fmt.Errorf("reading `retention_policy`: expected positive periods for `Completed` and `InProgress` only")
    }
    return []RetentionPolicyModel{{CompletedDays: days["Completed"], InProgressDays: days["InProgress"]}}, nil
}
```

**Repeatable objects:** If users define ordered rules with distinct names, keep the repeated blocks. See [duplicate validation][schema-collections] and the [provider check for unique names and order values][rule-uniqueness]. Do not apply the two-state example to a shipped collection or infer that every repeated value is invalid.

<a name="schema-collections"></a>

### Choosing a list or set

Under [IMPL-SCHEMA-009A], start with a list for a new field. A limit of three rules says nothing about how to identify them. A `TypeMap` remains appropriate for keyed values.

**Reject duplicates.** Suppose `aliases` accepts any non-empty strings, compares them case-sensitively and preserves their sequence on GET. A repeated name is a configuration error, not an instruction to discard one copy.

```go
"aliases": {
    Type:     pluginsdk.TypeList,
    Optional: true,
    Elem: &pluginsdk.Schema{
        Type:         pluginsdk.TypeString,
        ValidateFunc: validation.StringIsNotEmpty,
    },
},
```

The element validator checks one name. The Plugin SDK rejects `ValidateFunc` on the list itself. Call this check from [CustomizeDiff][impl-diff] with the resource diff. Here the schema guarantees a list of strings. An unknown name does not hide two known duplicates ([IMPL-SCHEMA-013]).

```go
func validateAliases(diff *pluginsdk.ResourceDiff) error {
	raw := diff.GetRawConfig()
	if !raw.IsKnown() || raw.IsNull() {
		return nil
	}
	aliases := raw.GetAttr("aliases")
	if !aliases.IsKnown() || aliases.IsNull() {
		return nil
	}
	seen := make(map[string]bool)
	for _, alias := range aliases.AsValueSlice() {
		if !alias.IsKnown() || alias.IsNull() {
			continue
		}
		name := alias.AsString()
		if seen[name] {
			return fmt.Errorf("`aliases` must not contain duplicate name `%s`", name)
		}
		seen[name] = true
	}
	return nil
}
```

**Require membership semantics.** Suppose `member_ids` accepts any non-empty opaque strings, not ARM resource IDs. `["b", "a", "b"]` and `["a", "b"]` select the same members at plan time. Repeated IDs are valid and reordering must not plan changes. Rejecting duplicates or sorting only on Read cannot implement that behavior.

```go
"member_ids": {
    Type:     pluginsdk.TypeSet,
    Required: true,
    Elem: &pluginsdk.Schema{
        Type:         pluginsdk.TypeString,
        ValidateFunc: validation.StringIsNotEmpty,
    },
},
```

**Preserve an existing normalized key.** In a `TypeSet` using [set.HashIPv6Address][ipv6-set-key], `2001:db8::1` and `2001:0db8:0000:0000:0000:0000:0000:0001` identify the same address. Add `2001:db8::2` and the set has two members in either input order. The same three strings in `member_ids` above are three distinct IDs.

Check the serialized Create and Update requests as well as final state under [IMPL-WF-001C]. Here the expander normalizes each member, so the request contains `2001:db8::1` and `2001:db8::2` once each. Replacing the set key with exact string matching would send `2001:db8::1` twice. If the service returns those three entries, both managed and data source Read still produce two set members, hiding the duplicate write.

For [existing nested sets][impl-flatten], check the actual membership key before relying on distinct Go objects. A helper extraction or field rename does not justify converting a shipped set to a list.

<!-- Contract Rule References -->

[IMPL-EVID-002]: ../../rules/implementation/IMPL-EVID-002.md#impl-evid-002
[IMPL-SCHEMA-009]: ../../rules/implementation/IMPL-SCHEMA-009.md#impl-schema-009
[IMPL-SCHEMA-009A]: ../../rules/implementation/IMPL-SCHEMA-009A.md#impl-schema-009a
[IMPL-SCHEMA-013]: ../../rules/implementation/IMPL-SCHEMA-013.md#impl-schema-013
[IMPL-SCHEMA-016]: ../../rules/implementation/IMPL-SCHEMA-016.md#impl-schema-016
[IMPL-WF-001C]: ../../rules/implementation/IMPL-WF-001C.md#impl-wf-001c

<!-- Internal Section Anchors -->

[schema-collections]: #schema-collections

<!-- Cross-Document Section Anchors -->

[impl-diff]: ./implementation-diff.md#impl-diff
[impl-flatten]: ./implementation-mapping.md#impl-flatten
[schema-capabilities]: ./schema-blocks.md#schema-capabilities

<!-- External Sources and Examples -->

[ipv6-set-key]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/tf/set/set.go#L44-L58
[rule-uniqueness]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/cdn/resources/cdn_frontdoor_batch_rule_set/definition.go#L997-L1025

<!-- SCHEMA-COLLECTIONS-EOF -->
