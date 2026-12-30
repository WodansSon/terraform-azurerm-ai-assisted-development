Part of the [owning contract](../../contracts/documentation-shared.md). Read this rule to EOF and verify `DOCS-NOTE-009-EOF` as the final marker.

<a name="docs-note-009"></a>

### DOCS-NOTE-009: Data source, list-resource, ephemeral-resource, and function field notes are prohibited
- Example: [Notes][docs-notes]
- **Rule**: On data source, List, ephemeral and function pages, describe arguments, attributes and nested fields concisely, defining only what each field is. Any field-level note is an Issue regardless of marker.
- **Provenance**: Local safeguard.
- **Evidence**:
  - The [lookup template][docs-lookup-template] illustrates short, field-definitional data source bullets.
  - Upstream contributor guidance in [`guide-list-resource.md`][guide-list-resource] shows concise query-argument bullets for list-resource docs
  - Upstream provider docs under `hashicorp/terraform-provider-azurerm/website/docs/ephemeral-resources/*.html.markdown` show concise ephemeral argument bullets plus only the top-level runtime-support note
  - The [function page][function-scalar-page] separates the behavioral caveat from the concise parameter list.
  - Added to keep [`/aztf-code-review-docs`](../../skills/aztf-code-review-docs/SKILL.md) and both writers consistent and prevent drift toward over-explained non-resource docs

<!-- Cross-Document Section Anchors -->

[docs-lookup-template]: ../../companions/documentation/lookup.md#docs-lookup-template
[docs-notes]: ../../companions/documentation/shared/notes.md#docs-notes

<!-- External Sources and Examples -->

[function-scalar-page]: https://github.com/hashicorp/terraform-provider-azurerm/blob/832bf7518263a420313c77512ad59d424c297140/website/docs/functions/normalise_resource_id.html.markdown
[guide-list-resource]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-list-resource.md

<!-- DOCS-NOTE-009-EOF -->
