Part of the [owning contract](../../contracts/implementation.md). Read this rule to EOF and verify `IMPL-WF-002D-EOF` as the final marker.

<a name="impl-wf-002d"></a>

### IMPL-WF-002D: Match the identity schema, importer and generated coverage
- Rule: For new or changed Resource Identity, establish the actual ID type and supported segments from the registered resource. The current contributor guide excludes `commonids.CompositeResourceID` and custom IDs outside `commonids` and the resource-manager SDK from generator support. Check the target revision and explain a verified inability to implement identity in the PR. Failed test inference alone does not establish that exception.
- Rule: For a [typed resource][impl-identity], implement `sdk.ResourceWithIdentity` with an `Identity()` pointer matching the validated ID. Check how the wrapper builds the schema and importer. For untyped resources, use the same ID in `pluginsdk.GenerateIdentitySchema` and `pluginsdk.ImporterValidatingIdentity` or its `Then` variant. Preserve custom import checks for both ID and identity imports.
- Rule: Match the identity type across declaration, import, callback, Create, Read and any List results. For a virtual identity inherited entirely from the parent, verify the parent's keys under `pluginsdk.ResourceTypeForIdentityVirtual`. A child with its own ID or tests hosted in a parent package is not virtual on that evidence alone.
- Rule: Compare the effective identity schema with [generated identity coverage][tests-identity] under [TEST-PATTERN-019] in the [testing contract](../../contracts/testing.md). Test generator flags do not change the runtime schema or satisfy [IMPL-WF-002C].
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`guide-resource-identity.md`][guide-resource-identity] describes both implementations, generator limitations and virtual identities. The [typed wrapper][identity-wrapper] and [importer][typed-importer] show both import paths. Compare the [runtime segment mapping][identity-segments] with a [virtual identity override][virtual-identity].

<!-- Contract Rule References -->

[IMPL-WF-002C]: ./IMPL-WF-002C.md#impl-wf-002c
[TEST-PATTERN-019]: ../testing/TEST-PATTERN-019.md#test-pattern-019

<!-- Cross-Document Section Anchors -->

[impl-identity]: ../../companions/implementation/implementation-identity.md#impl-identity
[tests-identity]: ../../companions/testing/testing-identity.md#tests-identity

<!-- External Sources and Examples -->

[guide-resource-identity]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-resource-identity.md
[identity-segments]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/tf/pluginsdk/resource_identity.go#L56
[identity-wrapper]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/sdk/wrapper_resource.go#L180
[typed-importer]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/tf/pluginsdk/imports.go#L62
[virtual-identity]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/storage/resources/storage_account_static_website/resource.go#L34

<!-- IMPL-WF-002D-EOF -->
