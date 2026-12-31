Part of the [owning contract](../../contracts/implementation.md). Read this rule to EOF and verify `IMPL-WF-001E-EOF` as the final marker.

<a name="impl-wf-001e"></a>

### IMPL-WF-001E: Place typed managed resource declarations by responsibility
- Rule: On revisions using per-resource packages, require the [split layout][impl-resource-package] for every new typed managed resource, conversion to `sdk.Resource` (including in place) and flat typed resource moving into its own package. Resource size and the original file boundaries do not change the destination.
- Rule: Declare the resource receiver type in `resource.go`. Put `ModelObject()` and all resource-owned Terraform state model types, including nested models, in `r_models.go`. Declare the types after the package clause and any imports, before the first function or method. Trace the returned model and its fields, not a naming suffix. Keep externally shared types with their owner; do not duplicate them.
- Rule: Put `Arguments()` and `Attributes()` in `r_schema.go` and each [supported lifecycle method][impl-typed-crud] in its corresponding `r_create.go`, `r_read.go`, `r_update.go` or `r_delete.go`. Do not add unsupported operations or change model tags or state behavior to organize files.
- Rule: During ordinary maintenance, preserve the existing layout. Do not require a retrofit for an unrelated edit, a data source or a resource remaining untyped.
- **Provenance**: Local safeguard.
- **Evidence**:
  - The [upstream overview][high-level-overview] allows small models and `ModelObject()` in `resource.go`. The [new resource guide][guide-new-resource] starts there. The toolkit instead keeps the model graph and its accessor together so the state shared by Create and Read is discoverable without inspecting each operation or deciding when a resource is large enough to split.
  - A [single model][model-single] and [nested models][model-nested] both precede `ModelObject()` in the same file in the provider.

<!-- Cross-Document Section Anchors -->

[impl-resource-package]: ../../companions/implementation/implementation-guide.md#impl-resource-package
[impl-typed-crud]: ../../companions/implementation/implementation-crud.md#impl-typed-crud

<!-- External Sources and Examples -->

[guide-new-resource]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-resource.md
[high-level-overview]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/high-level-overview.md
[model-nested]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/resource/resources/resource_provider_registration/r_models.go#L6-L18
[model-single]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/resource/resources/resource_provider_feature_registration/r_models.go#L6-L13

<!-- IMPL-WF-001E-EOF -->
