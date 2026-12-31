Part of the [owning contract](../../contracts/implementation.md). Read this rule to EOF and verify `IMPL-WF-006A-EOF` as the final marker.

<a name="impl-wf-006a"></a>

### IMPL-WF-006A: Select the Azure SDK and configured operation client
- Rule: Decide the Azure client independently of the Terraform SDK ([IMPL-WF-001A]) and ARM version ([IMPL-WF-006]). Identify the target plane, endpoint and operation. Use `hashicorp/go-azure-sdk` for new ARM work and supported data plane operations. Check Giovanni for Azure Storage data plane operations, not account management. Verify any other service-specific client against the checkout; do not infer support from a sibling.
- Rule: Do not build new functionality on the older autorest-based Microsoft Azure SDK for Go. Migrate a resource using it before adding fields. This is not a mandate to migrate an unrelated service, change Terraform SDKs or replace a client solely for a maintenance fix. Trace the operation, not just an auth import.
- Rule: Distinguish Kermit (`github.com/jackofallops/kermit/sdk/`) from the legacy Microsoft SDK (`github.com/Azure/azure-sdk-for-go/services/`). Both can use autorest. Identify the client that sends each request. The Microsoft SDK restriction does not apply to Kermit by association. For a Kermit replacement, verify that `hashicorp/go-azure-sdk` supports the same operation, plane and request semantics at the selected API version. An ARM client for the parent does not establish data plane support for its children.
- Rule: Reuse the [configured client][impl-clients] or endpoint-specific factory that owns the operation, even when another service supplies it. Follow the callback or Framework receiver through the generated service accessor and aggregate getter to the initialized field. Select the accessor by the operation it exposes, not by the directory, `AutoClient` type or an assumed `From` spelling. Preserve a directly returned SDK client without adding a wrapper.
- Rule: For managed operations affected by a client or SDK change, apply [IMPL-SCHEMA-006B] to the [request before and after migration][migration-target], including scope previously supplied by the client.
- Rule: If an operation client is missing, extend its owning service builder or factory with the configured environment, endpoint and authorizer for that plane. Do not assume ARM settings work for a data plane. Propagate every construction error the actual signature returns.
- Rule: Reuse existing aggregate wiring when it already supplies the service client. For a new handwritten registration, add the import, `Client` field and constructor assignment in `Build`. For generated registration, follow `Build` into `buildAutoClients` and preserve generated ownership. Verify initialization and both generated accessor files independently under [IMPL-WF-001D]; a getter alone does not initialize a client.
- Rule: Keep `internal/sdk`, `internal/preflight` and service implementations free of [direct and transitive imports][impl-import] of the aggregate `internal/clients` package. Use narrow account, feature and timeout helpers. Check the revision's dependency and concrete-type restrictions separately, including test scope and explicit exceptions. A subpackage is not the aggregate package.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`high-level-overview.md`][high-level-overview] distinguishes Terraform implementations from `Interaction with Azure`. [`best-practices.md`][best-practices] covers `Client & Package Dependencies`; see [AZG014 and AZG015][client-lint].
  - [`guide-new-resource.md`][guide-new-resource] and [`guide-new-data-source.md`][guide-new-data-source] show client configuration and access. Use the checkout's [client options][client-options] for exact field names.
  - [`guide-new-service-package.md`][guide-new-service-package] requires client registration and generation. The provider's [aggregate builder][client-builder] calls the [generated builder][client-generated-builder]. The [accessor generator][client-generator] reads both field sets and uses the builder assignment to locate the local package for an [external SDK type][client-direct-sdk].
  - The checkout illustrates [two accessors in one package][client-accessors], [ordinary `From` returning `AutoClient`][client-single-accessor], a [single-result constructor][client-single-result] and [operation-specific data plane authorization][client-data-plane]. These are supported shapes, not universal constructor or naming requirements.
  - A [Kermit data plane factory][client-kermit-factory] supplies the [actual Read request][client-kermit-read] alongside HashiCorp ARM clients. This is provider precedent, not a blanket prohibition on Kermit or approval for other operations.

<!-- Contract Rule References -->

[IMPL-SCHEMA-006B]: ./IMPL-SCHEMA-006B.md#impl-schema-006b
[IMPL-WF-001A]: ./IMPL-WF-001A.md#impl-wf-001a
[IMPL-WF-001D]: ./IMPL-WF-001D.md#impl-wf-001d
[IMPL-WF-006]: ./IMPL-WF-006.md#impl-wf-006

<!-- Cross-Document Section Anchors -->

[impl-clients]: ../../companions/implementation/implementation-clients.md#impl-clients
[impl-import]: ../../companions/implementation/implementation-import.md#impl-import
[migration-target]: ../../companions/implementation/migration-guide.md#migration-target

<!-- External Sources and Examples -->

[best-practices]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/best-practices.md
[client-accessors]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/containers/client/provider_gen.go#L8-L22
[client-builder]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/clients/client.go#L304-L327
[client-data-plane]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/storage/client/data_plane.go#L46-L74
[client-direct-sdk]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/analysisservices/client/client.go#L14-L22
[client-generated-builder]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/clients/client_gen.go#L14-L34
[client-generator]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/tools/generator-client-providers/main.go#L113-L278
[client-kermit-factory]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/appconfiguration/client/client.go#L10-L40
[client-kermit-read]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/appconfiguration/resources/app_configuration_key/r_read.go#L66-L71
[client-lint]: https://github.com/hashicorp/terraform-provider-azurerm/blob/573ba15352ef718503e63aadca2e59f5697f617c/.golangci.yml#L154
[client-options]: https://github.com/hashicorp/terraform-provider-azurerm/blob/573ba15352ef718503e63aadca2e59f5697f617c/internal/common/client_options.go#L36
[client-single-accessor]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/loadtestservice/client/provider_gen.go#L12
[client-single-result]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/frontdoor/client/client.go#L22
[guide-new-data-source]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-data-source.md
[guide-new-resource]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-resource.md
[guide-new-service-package]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-service-package.md
[high-level-overview]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/high-level-overview.md

<!-- IMPL-WF-006A-EOF -->
