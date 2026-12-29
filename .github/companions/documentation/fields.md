# Field descriptions and ordering

This companion illustrates the [documentation contract](../../instructions/documentation-compliance-contract.instructions.md). The contract owns the requirements.

Read this guide to EOF and verify `DOCUMENTATION-FIELDS-EOF` as the final marker. Stop if either check fails.

<a name="docs-field-order"></a>

## Field ordering

For top-level resource and data source arguments, use [DOCS-ARG-002] for the order and [DOCS-ARG-010] for the evidence in the [docs contract](../../instructions/documentation-compliance-contract.instructions.md). Trace the ID used by Create or Read back to its schema arguments. A related resource's ID is not necessarily part of this object's ID.

These hypothetical paths omit fixed prefixes. The braces identify the actual input arguments, not the Go parameter names.

| Documented object | ID path | Start of Arguments Reference |
| --- | --- | --- |
| Resource in a Resource Group | `resourceGroups/{resource_group_name}/.../parents/{name}` | `name`, `resource_group_name`, `location` |
| Child with a single parent ID | `{parent_resource_id}/children/{name}` | `name`, `parent_resource_id`, `location` |
| Child with separate parent inputs | `resourceGroups/{resource_group_name}/.../parents/{parent_name}/children/{name}` | `name`, `resource_group_name`, `parent_name`, `location` |
| Data source reading that child by the same inputs, with computed `location` | `resourceGroups/{resource_group_name}/.../parents/{parent_name}/children/{name}` | `name`, `resource_group_name`, `parent_name` |
| Data source reading the parent, with computed `location` | `resourceGroups/{resource_group_name}/.../parents/{name}` | `name`, `resource_group_name` |

The resource rows assume configurable `location`. If a child uses `{parent_resource_id}/bindings/{binding_key}`, followed by optional `location`, required `mode` and `capacity`, and optional `tags` and `zone_enabled`, the complete order is `binding_key`, `parent_resource_id`, `location`, `capacity`, `mode`, `zone_enabled`, `tags`. Do not invent a separate group input. A required `resource_group_name` for an unrelated object would sort after `mode`.

An inline block is not a child resource page. Under [DOCS-SHAPE-006], a block with required `mode` and `capacity` and optional `zone` and `tags` reads `capacity`, `mode`, `tags`, `zone`. Under [DOCS-ATTR-005], nested exports read `address`, `id`, `zone`, unlike the top-level `id`, `address`, `zone`. Move notes with their fields and recheck `above` and `below` after sorting block subsections.

## Shape and position

A map of tags takes `tags = { owner = "example" }`; a primitive list takes `zones = ["1", "2"]`, not `zones { ... }`. For a repeated `endpoint` set, `endpoint[0]` is invalid. For a singleton list, indexing still needs evidence that the block is returned ([DOCS-SHAPE-001], [DOCS-SHAPE-005]).

The `identity` **argument** uses `An`, indicates optionality and introduces its inputs with `supports`. The same block as an **attribute** has no requiredness and uses `exports` ([DOCS-SHAPE-002], [DOCS-SHAPE-003]):

```markdown
* `identity` - (Optional) An `identity` block as defined below.

---

An `identity` block supports the following:

* `type` - (Required) The identity type.
```

```markdown
* `identity` - An `identity` block as defined below.

---

An `identity` block exports the following:

* `principal_id` - The principal ID of the identity.
```

When both `configuration` and `identity` are arguments, put both bullets first. Then separate the subsections with `---`. The `configuration` subsection can refer to `identity` below; the reverse reference points above ([DOCS-SHAPE-004], [DOCS-SHAPE-007], [DOCS-SHAPE-008]).

## Core semantics and caveats

For a managed resource whose `mode` is unconditionally immutable, four sentences can belong together ([DOCS-ARG-011], [DOCS-ARG-009]). Only the extra advice moves to the adjacent note:

```markdown
* `mode` - (Optional) The operating mode. Possible values are `Basic` and `Premium`. Defaults to `Basic`. Changing this forces a new resource to be created.

-> **Note:** Check regional capacity before scheduling a large deployment.
```

If `mode` is instead a computed data source attribute, write `The operating mode.` without defaults, enum choices, notes or replacement language. For other cases see [note examples][docs-notes].

For `auto_scaling_enabled`, write "Whether `auto scaling` is enabled." A schema default of `false` adds "Defaults to `false`." to the argument, not the export. For `timeout_seconds` with a default of `300`, write "The timeout in seconds. Defaults to `300`."

## Conditional replacement

For conditional replacement ([DOCS-ARG-003]), follow the actual plan check. If switching groups in either direction forces replacement but changing within a group does not, an adjacent note could read:

~> **Note:** Changing `mode` between the two groups (`A` and `B`; `C` and `D`) forces a new resource to be created.

For a one-way condition, name only the proven direction, such as changing from `A` to `C`.

<!-- Contract Rule References -->

[DOCS-ARG-002]: ../../rules/documentation/DOCS-ARG-002.md#docs-arg-002
[DOCS-ARG-003]: ../../rules/documentation/DOCS-ARG-003.md#docs-arg-003
[DOCS-ARG-009]: ../../rules/documentation/DOCS-ARG-009.md#docs-arg-009
[DOCS-ARG-010]: ../../rules/documentation/DOCS-ARG-010.md#docs-arg-010
[DOCS-ARG-011]: ../../rules/documentation/DOCS-ARG-011.md#docs-arg-011
[DOCS-ATTR-005]: ../../rules/documentation/DOCS-ATTR.md#docs-attr-005
[DOCS-SHAPE-001]: ../../rules/documentation/DOCS-SHAPE.md#docs-shape-001
[DOCS-SHAPE-002]: ../../rules/documentation/DOCS-SHAPE.md#docs-shape-002
[DOCS-SHAPE-003]: ../../rules/documentation/DOCS-SHAPE.md#docs-shape-003
[DOCS-SHAPE-004]: ../../rules/documentation/DOCS-SHAPE.md#docs-shape-004
[DOCS-SHAPE-005]: ../../rules/documentation/DOCS-SHAPE.md#docs-shape-005
[DOCS-SHAPE-006]: ../../rules/documentation/DOCS-SHAPE.md#docs-shape-006
[DOCS-SHAPE-007]: ../../rules/documentation/DOCS-SHAPE.md#docs-shape-007
[DOCS-SHAPE-008]: ../../rules/documentation/DOCS-SHAPE.md#docs-shape-008

<!-- Cross-Document Section Anchors -->

[docs-notes]: shared/notes.md#docs-notes

<!-- DOCUMENTATION-FIELDS-EOF -->
