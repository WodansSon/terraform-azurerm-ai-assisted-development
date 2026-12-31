# Schema, typed models and shared expand and flatten helpers

This companion illustrates the [implementation contract](../../contracts/implementation.md).

When selected, read this guide to EOF and verify `IMPLEMENTATION-MAPPING-EOF` as the final marker. Stop if either check fails.

### Schema Design Patterns

#### Common Schema Patterns

For this resource, `name` identifies the final ID segment and `resource_group_name` identifies its parent. The following entries are from its argument map:

```go
"name": {
    Type:         pluginsdk.TypeString,
    Required:     true,
    ForceNew:     true,
    ValidateFunc: validate.ServiceName,
},
"resource_group_name": commonschema.ResourceGroupName(),
"location":            commonschema.Location(),
"size": {
    Type:     pluginsdk.TypeString,
    Optional: true,
},
"tags": commonschema.Tags(),
```

Omitting `ForceNew` does not implement an update to `size`; verify that the resource's Update path applies the change. See [Field Ordering Standards][schema-order] for a typed schema with separate computed attributes.

#### ValidateFunc Patterns

Compare [two validators for the same SDK enum][schema-enums] under [IMPL-SCHEMA-004]. An explicit list can be correct even when the SDK exposes `PossibleValuesForMode()`. Check both what the validator admits and what it excludes.

For [IMPL-SCHEMA-005], see the [validator placement examples][schema-validation] for direct reuse, inline composition, a single parse and a service-local validator.

<a name="impl-mapping"></a>

#### Expand/Flatten Function Patterns

Choose the mapping from the caller under [IMPL-WF-001C]. The next two examples are **alternatives** for the same singleton block, not two implementations to add to one resource. Compare [repeatable and primitive inputs][impl-collections] with their [flattened results][impl-flatten] and see [helper ownership][impl-helpers] for reuse.

- `configuration` is an optional `TypeList` with `MaxItems: 1`. A configured block requires `logging_enabled` (`TypeBool`) and `priority` (`TypeInt`, 0 to 100). Both `false` and `0` must reach the request.
- Assume `serviceapi.Configuration` has `LoggingEnabled *bool` and `Priority *int64`. In this example only, missing child values on Read mean `false` and `0`, and returned priorities fit in `int`. Verify those assumptions before using `pointer.From` or narrowing a number.
- No block maps to `nil` on Create. A missing API object maps to no block on Read. Neither proves that omission clears a previous configuration on Update ([IMPL-PATCH-002]).

<a name="impl-typed-model"></a>

##### Typed model

After checking the error from `metadata.Decode(&model)`, pass `model.Configuration` to the expander. On Read, assign `state.Configuration = flattenServiceConfiguration(props.Configuration)` before `return metadata.Encode(&state)`. The SDK converts between Plugin SDK values and the tagged fields.

```go
type ServiceModel struct {
    Configuration []ConfigurationModel `tfschema:"configuration"`
}

type ConfigurationModel struct {
    LoggingEnabled bool  `tfschema:"logging_enabled"`
    Priority       int64 `tfschema:"priority"`
}

func expandServiceConfiguration(input []ConfigurationModel) *serviceapi.Configuration {
    if len(input) == 0 {
        return nil
    }

    return &serviceapi.Configuration{
        LoggingEnabled: pointer.To(input[0].LoggingEnabled),
        Priority:       pointer.To(input[0].Priority),
    }
}

func flattenServiceConfiguration(input *serviceapi.Configuration) []ConfigurationModel {
    if input == nil {
        return []ConfigurationModel{}
    }

    return []ConfigurationModel{{
        LoggingEnabled: pointer.From(input.LoggingEnabled),
        Priority:       pointer.From(input.Priority),
    }}
}
```

For example, `false` and `0` should produce two non-nil pointers and round-trip as **one block**, not an empty list. Replacing `[]ConfigurationModel` with `[]any` removes the nested field tags the SDK uses. Check the decoded fields and saved values even when no error is returned.

##### Direct Plugin SDK access during maintenance

Here the caller passes `d.Get("configuration").([]any)` and checks the error from `d.Set("configuration", flattenServiceConfiguration(props.Configuration))`. The schema above supplies the block map and its child types. `any` is an alias for `interface{}`; changing the spelling does not convert a raw list to a model slice.

```go
func expandServiceConfiguration(input []any) *serviceapi.Configuration {
    if len(input) == 0 || input[0] == nil {
        return nil
    }

    raw := input[0].(map[string]any)
    return &serviceapi.Configuration{
        LoggingEnabled: pointer.To(raw["logging_enabled"].(bool)),
        Priority:       pointer.To(int64(raw["priority"].(int))),
    }
}

func flattenServiceConfiguration(input *serviceapi.Configuration) []any {
    if input == nil {
        return []any{}
    }

    return []any{
        map[string]any{
            "logging_enabled": pointer.From(input.LoggingEnabled),
            "priority":        int(pointer.From(input.Priority)),
        },
    }
}
```

<a name="impl-collections"></a>

##### Expanding collections in Create

Under [IMPL-WF-001C], the `MaxItems: 1` constraint above makes the guarded `input[0]` sufficient. The following typed inputs also decode to slices, but each accepts multiple values.

```go
type CollectionModel struct {
	Targets []TargetModel     `tfschema:"target"`
	Members []MemberModel     `tfschema:"member"`
	Modes   []string          `tfschema:"modes"`
	Labels  map[string]string `tfschema:"labels"`
}

type MemberModel struct {
	Name   string `tfschema:"name"`
	Region string `tfschema:"region"`
}
```

**Ordered blocks.** In the [shared target example][impl-helpers], `target` is an optional `TypeList` accepting up to five blocks. Each requires `name`, `enabled` and `priority`. The SDK accepts a slice with `omitempty`; here an empty list on Create means omission.

```go
type TargetModel struct {
	Name     string `tfschema:"name"`
	Enabled  bool   `tfschema:"enabled"`
	Priority int64  `tfschema:"priority"`
}

func expandTargets(input []TargetModel) []serviceapi.Target {
	if len(input) == 0 {
		return nil
	}

	targets := make([]serviceapi.Target, 0, len(input))
	for _, target := range input {
		targets = append(targets, serviceapi.Target{
			Name:     target.Name,
			Enabled:  pointer.To(target.Enabled),
			Priority: pointer.To(target.Priority),
		})
	}
	return targets
}
```

With `properties.Targets = expandTargets(model.Targets)`, inputs `("first", true, 5)` and `("second", false, 0)` must reach the request in that order. Test the second block's values, not just the count: appending `input[0]` twice would also produce two entries.

**Existing set.** The shipped `member` `TypeSet` identifies each member by its `name` and `region` together. The decoder supplies `model.Members` as a slice of tagged blocks. The API accepts members in any order. That fact alone would not justify [choosing a set][schema-collections] for a new field under [IMPL-SCHEMA-009A].

```go
properties.Members = make([]serviceapi.Member, 0, len(model.Members))
for _, member := range model.Members {
	properties.Members = append(properties.Members, serviceapi.Member{
		Name:   member.Name,
		Region: member.Region,
	})
}
```

`("team", "east")` and `("team", "west")` must both survive. A map keyed only by name would lose one. Reversing the input order or repeating an identical member does not change membership. For a direct Plugin SDK read, `d.Get("member").(*pluginsdk.Set).List()` supplies raw elements in hash order, not configuration order.

**Primitive values.** A required `modes` `TypeList` has string elements validated against the supported SDK values. Here `model.Modes` is `[]string` and the API expects `[]serviceapi.Mode` in the supplied order:

```go
properties.Modes = make([]serviceapi.Mode, 0, len(model.Modes))
for _, mode := range model.Modes {
	properties.Modes = append(properties.Modes, serviceapi.Mode(mode))
}
```

For an API that accepts repeated modes, `["A", "B", "A"]` stays `["A", "B", "A"]`. No element is a block map.

<a name="impl-flatten"></a>

##### Flattening collections for Read and List

Continue the [collection example][impl-collections]. Here a complete response contains the target and member slices shown above, `Modes []serviceapi.Mode` and computed `Labels map[string]string`. Target order is authoritative, omitted targets mean none, and the service defines absent `Enabled` and `Priority` as `false` and `0`. As in the [singleton example][impl-typed-model], those values do not mean the block is absent.

```go
func flattenCollections(props serviceapi.Properties) CollectionModel {
	state := CollectionModel{
		Targets: make([]TargetModel, 0, len(props.Targets)),
		Members: make([]MemberModel, 0, len(props.Members)),
		Modes:   make([]string, 0, len(props.Modes)),
		Labels:  props.Labels,
	}
	for _, target := range props.Targets {
		state.Targets = append(state.Targets, TargetModel{
			Name:     target.Name,
			Enabled:  pointer.From(target.Enabled),
			Priority: pointer.From(target.Priority),
		})
	}
	for _, member := range props.Members {
		state.Members = append(state.Members, MemberModel{
			Name:   member.Name,
			Region: member.Region,
		})
	}
	for _, mode := range props.Modes {
		state.Modes = append(state.Modes, string(mode))
	}
	return state
}
```

Call this conversion inside the [shared resource flattener][impl-helpers] after verifying the response. Read and List both use it. If List returns only a summary, obtain required detail before mapping; do not interpret missing detail as an empty collection. Keep [saved values][impl-read-state] specific to the caller. A lookup exposing only names does not need the managed state writer.

Check the encoded result, not just the slices:

- The second target remains `("second", false, 0)`. A removed optional target list has zero blocks, not one blank block. `MaxItems: 1` on a singleton would not stop the state writer from writing two.
- The modes remain `["A", "B", "A"]`. Each label retains its key and value. Do not deduplicate the modes or turn a keyed map into a list.
- Both `("team", "east")` and `("team", "west")` survive the existing set with two configurable fields. If the set function uses only `name`, the two collapse. The default nested set function also ignores a computed-only `region` alongside configurable `name`, but includes it when **all** children are computed. Check what the schema needs to distinguish.

**Different ordering contract.** Suppose instead that configuration requires unique priorities in ascending order, but GET can return any sequence. In that variant only, sort the freshly built target blocks together before returning `state`:

```go
slices.SortFunc(state.Targets, func(a, b TargetModel) int {
	return cmp.Compare(a.Priority, b.Priority)
})
```

This restores the declared order without detaching a target's fields. Applying it to the original example would incorrectly move the second target before the first.

<a name="impl-state-writes"></a>

##### Mixed state writes

For [IMPL-WF-001C], suppose a typed Read keeps the raw `configuration` flattener above during a conversion. The schema contains `configuration`, but the model passed to `Encode` has only a tagged `name` field. After the lookup and identity checks:

```go
state := ItemModel{Name: name}
if err := metadata.ResourceData.Set("configuration", flattenServiceConfiguration(props.Configuration)); err != nil {
	return fmt.Errorf("setting `configuration`: %+v", err)
}
return metadata.Encode(&state)
```

Here `Encode` writes only `name`. The direct write survives, including the empty list that clears a previous block when the API omits it. Compare a [provider Read][connector-read] with the [fields in its model][connector-model].

**Counterexample:** Add an active `tfschema:"configuration"` slice to `ItemModel` but leave the code above unchanged. The [encoder][resource-encoder] writes the unpopulated slice over the populated block. Instead, switch to the [typed flattener][impl-typed-model] and replace the direct setter with `state.Configuration = flattenServiceConfiguration(props.Configuration)` before encoding. A returned block containing `false` and `0` now survives as one block.

<!-- Contract Rule References -->

[IMPL-PATCH-002]: ../../rules/implementation/IMPL-PATCH-002.md#impl-patch-002
[IMPL-SCHEMA-004]: ../../rules/implementation/IMPL-SCHEMA-004.md#impl-schema-004
[IMPL-SCHEMA-005]: ../../rules/implementation/IMPL-SCHEMA-005.md#impl-schema-005
[IMPL-SCHEMA-009A]: ../../rules/implementation/IMPL-SCHEMA-009A.md#impl-schema-009a
[IMPL-WF-001C]: ../../rules/implementation/IMPL-WF-001C.md#impl-wf-001c

<!-- Internal Section Anchors -->

[impl-collections]: #impl-collections
[impl-flatten]: #impl-flatten
[impl-typed-model]: #impl-typed-model

<!-- Cross-Document Section Anchors -->

[impl-helpers]: ./implementation-guide.md#impl-helpers
[impl-read-state]: ./implementation-read.md#impl-read-state
[schema-collections]: ./schema-collections.md#schema-collections
[schema-enums]: ./schema-validation.md#schema-enums
[schema-order]: ./schema-naming.md#schema-order
[schema-validation]: ./schema-validation.md#schema-validation

<!-- External Sources and Examples -->

[connector-model]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/databricks/resources/databricks_access_connector/r_models.go#L6
[connector-read]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/databricks/resources/databricks_access_connector/r_read.go#L57
[resource-encoder]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/sdk/resource_encode.go#L30

<!-- IMPLEMENTATION-MAPPING-EOF -->
