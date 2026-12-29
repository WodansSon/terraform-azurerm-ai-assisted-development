Part of the [owning contract](../../instructions/documentation-compliance-contract.instructions.md). Read this rule to EOF and verify `DOCS-WORD-003-EOF` as the final marker.

<a name="docs-word-003"></a>

### DOCS-WORD-003: Summary wording for managed resources, data sources, list resources, and ephemeral resources
- Example: [Resource][docs-resource-template], [Lookup][docs-lookup-template], [List][docs-list], [Ephemeral][docs-ephemeral]
- **Rule**: Resource docs should start with an action verb (prefer `Manages ...`).
- **Rule**: Data source docs should start with a retrieval verb (prefer `Gets information about ...`).
- **Rule**: List-resource docs should start with a list verb (prefer `Lists ... resources.`).
- **Rule**: Ephemeral-resource docs should start with `Use this to access information about an existing ...`.
- **Rule**: Data source summary sentences must not use resource-only wording (for example `Manages`, `Creates`, or ForceNew wording).
- **Rule**: List-resource summary sentences must not use resource-only or data-source-only wording (for example `Manages`, `Creates`, or `Gets information about ...`).
- **Rule**: Ephemeral-resource summary sentences must not use managed-resource wording such as `Manages` or `Creates`.

<!-- Cross-Document Section Anchors -->

[docs-ephemeral]: ../../companions/documentation/ephemeral.md#docs-ephemeral
[docs-list]: ../../companions/documentation/list.md#docs-list
[docs-lookup-template]: ../../companions/documentation/lookup.md#docs-lookup-template
[docs-resource-template]: ../../companions/documentation/resource.md#docs-resource-template

<!-- DOCS-WORD-003-EOF -->
