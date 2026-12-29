Part of the [owning contract](../../instructions/documentation-compliance-contract.instructions.md). Read this rule to EOF and verify `DOCS-ARG-012-EOF` as the final marker.

<a name="docs-arg-012"></a>

### DOCS-ARG-012: List-resource query arguments should be ordered alphabetically
- Example: [List][docs-list]
- **Scope**: list-resource docs under `website/docs/list-resources/**`.
- **Rule**: Query arguments in list-resource docs should be ordered alphabetically.
- **Rule**: If the list-resource config schema marks an argument as required, keep required arguments first and then order within required and optional groups alphabetically.
- **Provenance**: Inferred maintainer convention.
- **Evidence**:
  - Upstream contributor guidance in [`guide-list-resource.md`][guide-list-resource] shows `resource_group_name` before `subscription_id` in the list-resource `Argument Reference`
  - List-resource query config documents filters rather than resource identity fields, so the resource/data-source ID ordering pattern does not apply directly

<!-- Cross-Document Section Anchors -->

[docs-list]: ../../companions/documentation/list.md#docs-list

<!-- External Sources and Examples -->

[guide-list-resource]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-list-resource.md

<!-- DOCS-ARG-012-EOF -->
