# Field naming, consistency and ordering

This companion illustrates the [implementation contract](../../contracts/implementation.md).

When selected, read this guide to EOF and verify `SCHEMA-NAMING-EOF` as the final marker. Stop if either check fails.

## Field Naming Standards

### Descriptive Field Names

```go
// PREFERRED - Descriptive and clear
"log_scrubbing_rule": {
    Type:     pluginsdk.TypeList,
    Optional: true,
    Elem: &pluginsdk.Resource{
        Schema: map[string]*pluginsdk.Schema{
            "match_variable": {
                Type:     pluginsdk.TypeString,
                Required: true,
            },
        },
    },
},

// AVOID - Generic or ambiguous names
"scrubbing_rule": {  // Too generic - what kind of scrubbing?
    Type:     pluginsdk.TypeList,
    Optional: true,
},
"rule": {  // Too vague - what kind of rule?
    Type:     pluginsdk.TypeList,
    Optional: true,
},
```

<a name="schema-consistency"></a>

### Consistency Across Resources

Use [IMPL-SCHEMA-014] for the name and [IMPL-SCHEMA-003] for the validator. The [basic field][schema-fields] uses `timeout_in_seconds` and `IntBetween(1, 3600)` because every integer in that interval is valid. Suppose a second operation accepts retry intervals of only 5, 15, or 30 seconds and an ISO 8601 retention period from one to twelve hours:

```go
"retention_period": {
    Type:         pluginsdk.TypeString,
    Optional:     true,
    ValidateFunc: validation.ISO8601DurationBetween("PT1H", "PT12H"),
},

"retry_interval_in_seconds": {
    Type:         pluginsdk.TypeInt,
    Optional:     true,
    ValidateFunc: validation.IntInSlice([]int{5, 15, 30}),
},
```

`PT2H` already carries its unit. The interval needs a unit in its name, but `IntBetween(5, 30)` would incorrectly accept `10`. If an existing resource exposes `response_timeout_seconds`, preserve that public key during maintenance. Check its own limits and trace the units through writes and refreshed state. A resource property is not the provider's CRUD deadline.

**Different wire units:** For this [existing `size_in_tb` argument][pool-schema], `2` is within 1-2048. [Create][pool-create] and [Update][pool-update] widen to `int64` before multiplying by 1024 four times: `2199023255552` bytes. [Read][pool-read] reverses the conversion so Terraform sees `2`, not a perpetual change. Check the operation's units and range before reusing that factor.

<a name="schema-order"></a>

### Field Ordering Standards

Apply [IMPL-SCHEMA-002] in the [implementation contract](../../contracts/implementation.md) to the actual Create or lookup ID. These examples omit fixed prefixes and provider-supplied segments. Braces identify Terraform arguments.

| ID path or lookup | Declaration order |
| --- | --- |
| `resourceGroups/{resource_group_name}/parents/{parent_name}/children/{name}` | `name`, `resource_group_name`, `parent_name` for both the resource and a lookup using those inputs. Computed `location` stays with the outputs. |
| `locations/{location}/parents/{parent_name}/children/{name}` | `name`, `location`, `parent_name`. The configurable location supplies an ID segment, so declare it only once, before `parent_name`. |
| `{parent_resource_id}/bindings/{binding_key}` with configurable `location`, required `mode` and `capacity`, optional `tags` and `zone_enabled` | `binding_key`, `parent_resource_id`, `location`, `capacity`, `mode`, `zone_enabled`, `tags`. The parent ID supplies the whole prefix. |
| A lookup returns a service-generated ID. Its required filters are `name` and `category`. | `category`, `name`. Neither filter supplies an ID segment. |

If an existing schema starts with `name`, `parent_name`, `resource_group_name`, adding optional `enabled` before `tags` does not move either parent.

For a data source that looks up `name` and returns four computed fields, adding `zones` puts it immediately before `tags`:

| Go declaration | Field order |
| --- | --- |
| Typed `Arguments()` | `name` |
| Typed `Attributes()` | `access_tier`, `location`, `zones`, `tags` |
| Untyped `Schema` | `name`, `access_tier`, `location`, `zones`, `tags` |

This typed resource uses the [basic fields][schema-fields]. Its ID ends with `name` and is scoped to `resource_group_name`.

```go
func (r ServiceResource) Arguments() map[string]*pluginsdk.Schema {
    return map[string]*pluginsdk.Schema{
        "name": {
            Type:         pluginsdk.TypeString,
            Required:     true,
            ForceNew:     true,
            ValidateFunc: validate.ServiceName,
        },
        "resource_group_name": commonschema.ResourceGroupName(),
        "location":            commonschema.Location(),

        "enabled": {
            Type:     pluginsdk.TypeBool,
            Optional: true,
            Default:  true,
        },
        "timeout_in_seconds": {
            Type:         pluginsdk.TypeInt,
            Optional:     true,
            ValidateFunc: validation.IntBetween(1, 3600),
        },
        "tags": commonschema.Tags(),
    }
}

func (r ServiceResource) Attributes() map[string]*pluginsdk.Schema {
    return map[string]*pluginsdk.Schema{
        "endpoint": {Type: pluginsdk.TypeString, Computed: true},
        "status":   {Type: pluginsdk.TypeString, Computed: true},
    }
}
```

<a name="schema-names"></a>

### Upstream Property Naming Rules

Apply [IMPL-SCHEMA-014] to each public path. The same ID can have different spellings on different surfaces:

| Terraform schema history | Name to use |
| --- | --- |
| Managed argument shipped as `loadbalancer_id` | Keep `loadbalancer_id` through a [package move][migration-package-move] or SDK conversion. |
| New List filter for the same Load Balancer ID, registered target shortened to `lb` | `load_balancer_id`, not `lb_id` or `loadbalancer_id`. |
| New reference to a Load Balancer Backend Address Pool | `load_balancer_backend_address_pool_id`, not `backend_address_pool_id`. |
| A new block replaces `vm_sizes` in an approved transition | `virtual_machine_size`, not `vm_size` or `virtualmachine_size`. Keep the old path for its compatibility period. |
| New `ResilientVMCreationEnabled` setting beside a shipped `vm` key | `resilient_virtual_machine_creation_enabled`. Leave the SDK member unchanged. |
| Users configure retention rules in the Portal; the API calls the criteria `taggingCriteria` | Name the new block `retention_rule`. Map it to the API criteria; it does not configure Azure tags. |
| Suppose the CLI is the primary interface and calls `maxParallel` `--worker-count` | Use `worker_count` for a new argument. Keep `max_parallel` if already shipped. Both map to the unchanged API member. |

**Scoped naming exception:** Suppose `copy.worker_pool_id` already identifies the destination. A documented decision permits `copy.source_pool_id` for the new source in that block only. Compare three proposed paths under [IMPL-EVID-002]:

| New path | Evidence | Authoring and review outcome |
| --- | --- | --- |
| `copy.source_pool_id` | The decision explicitly covers this source. | Use `source_pool_id`. No finding. |
| `schedule.pool_id` | The validator and request both identify a Worker Pool. The `copy` exception does not apply. | Use `schedule.worker_pool_id`. Each review reports the missing `worker` qualifier once as an Issue. |
| `policy.pool_id` | The validator accepts any resource ID and the request passes it through unchanged. | State that the referenced resource type is unknown. Do not guess a replacement, assume an exception or raise a naming finding. |

Carry each spelling through its schema, model tag, mappings, tests and documentation. Use `resource_group_name` rather than `rg_name`, but keep established terms such as `mtls_required` and `data_storage_size_in_gb`. See [units of measure][schema-consistency].

- Use `_enabled` for booleans by default, but prefer more accurate stateful names such as `mtls_required` or `terms_of_service_accepted` when `_enabled` would be awkward or misleading.
- Flip negative API booleans into affirmative provider names and avoid `is_` or `no_` prefixes in public schema.
- Other suffixes can identify an encoding (`_base64`), time reference (`_in_utc`), or percentage (`_percentage`).

<a name="schema-collection-names"></a>

### Collection names

Compare the [three upstream Go schemas][collection-names] under [IMPL-SCHEMA-016]. All use `TypeList`. In this rule set, each `rule` block configures one object, while `allowed_ip_ranges` supplies several strings in one argument:

```hcl
allowed_ip_ranges = ["192.0.2.0/24", "198.51.100.0/24"]

rule { name = "east" }
rule { name = "west" }
```

The lookup returns both objects in computed-only `rules`. For the order shown, `data.azurerm_example_rule_set.example.rules[*].name` returns `["east", "west"]`.

An `Optional` + `Computed` block that users configure is still `rule`. A computed singleton wrapped in a list does not return multiple objects. If the configured block already shipped as `rules`, keep that spelling under [IMPL-SCHEMA-014].

<!-- Contract Rule References -->

[IMPL-EVID-002]: ../../rules/implementation/IMPL-EVID-002.md#impl-evid-002
[IMPL-SCHEMA-002]: ../../rules/implementation/IMPL-SCHEMA-002.md#impl-schema-002
[IMPL-SCHEMA-003]: ../../rules/implementation/IMPL-SCHEMA-003.md#impl-schema-003
[IMPL-SCHEMA-014]: ../../rules/implementation/IMPL-SCHEMA-014.md#impl-schema-014
[IMPL-SCHEMA-016]: ../../rules/implementation/IMPL-SCHEMA-016.md#impl-schema-016

<!-- Internal Section Anchors -->

[schema-consistency]: #schema-consistency

<!-- Cross-Document Section Anchors -->

[migration-package-move]: ./migration-guide.md#migration-package-move
[schema-fields]: ./schema-patterns.md#schema-fields

<!-- External Sources and Examples -->

[collection-names]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/contributing/topics/reference-naming.md#singular-and-plural-block-property-naming-conventions
[pool-create]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/netapp/resources/netapp_pool/r_create.go#L42-L53
[pool-read]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/netapp/resources/netapp_pool/r_read.go#L52-L55
[pool-schema]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/netapp/resources/netapp_pool/r_schema.go#L49-L54
[pool-update]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/netapp/resources/netapp_pool/r_update.go#L31-L37

<!-- SCHEMA-NAMING-EOF -->
