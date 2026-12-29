# Configurable timeouts

This companion illustrates the [documentation contract](../../instructions/documentation-compliance-contract.instructions.md). The contract owns the requirements.

Read this guide to EOF and verify `DOCUMENTATION-TIMEOUTS-EOF` as the final marker. Stop if either check fails.

<a name="docs-timeouts"></a>

## Exact durations

Under [DOCS-TIMEOUT-001], use `(Defaults to 1 hour)`, `(Defaults to 90 minutes)`, and `(Defaults to 2 hours)` for 60, 90, and 120 minutes respectively. Use `90 minutes`, not `1.5 hours` or `1 hour and 30 minutes`.

## Operations without Update

This resource exposes create, read, and delete timeouts but no update timeout. Contrast it with the [full resource template][docs-resource-template].

```markdown
## Timeouts

The `timeouts` block allows you to specify [timeouts](https://developer.hashicorp.com/terraform/language/resources/configure#define-operation-timeouts) for certain actions:

* `create` - (Defaults to 30 minutes) Used when creating the Service Resource.
* `read` - (Defaults to 5 minutes) Used when retrieving the Service Resource.
* `delete` - (Defaults to 30 minutes) Used when deleting the Service Resource.
```

The [lookup template][docs-lookup-template] exposes only Read. An internal polling deadline without a configurable timeout does not add a section ([DOCS-STRUCT-003]).

Use the developer link above for a new page. The same legacy link on an existing untouched section is not a defect; without revision evidence, do not infer a new page ([DOCS-TIMEOUT-002], [DOCS-TIMEOUT-003]).

<!-- Contract Rule References -->

[DOCS-STRUCT-003]: ../../rules/documentation/DOCS-STRUCT.md#docs-struct-003
[DOCS-TIMEOUT-001]: ../../rules/documentation/DOCS-TIMEOUT.md#docs-timeout-001
[DOCS-TIMEOUT-002]: ../../rules/documentation/DOCS-TIMEOUT.md#docs-timeout-002
[DOCS-TIMEOUT-003]: ../../rules/documentation/DOCS-TIMEOUT.md#docs-timeout-003

<!-- Cross-Document Section Anchors -->

[docs-lookup-template]: lookup.md#docs-lookup-template
[docs-resource-template]: resource.md#docs-resource-template

<!-- DOCUMENTATION-TIMEOUTS-EOF -->
