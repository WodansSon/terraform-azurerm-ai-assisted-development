Part of the [owning contract](../../contracts/implementation.md). Read this rule to EOF and verify `IMPL-WF-004-EOF` as the final marker.

<a name="impl-wf-004"></a>

### IMPL-WF-004: Ephemeral resources must follow the framework ephemeral pattern
- Rule: For a new `sdk.EphemeralResource`, use `internal/services/{{SERVICE_NAME}}/resources/{{RESOURCE_NAME}}/ephemeral.go`. For maintenance, follow the [registered factory][impl-ephemeral] to the receiver's package, not a filename. Service-root registration is valid; a service-root implementation is not. For a verified flat target, stop authoring only that target, explain the exclusion and continue supported work. Managed resource migration does not apply.
- Rule: AzureRM requires `Metadata`, `Configure`, `Schema` and `Open`, not managed CRUD. Add `Renew` or `Close` only when the operation needs renewal or cleanup respectively.
- Rule: Under [IMPL-WF-001D], register the [ephemeral factory][impl-ephemeral] in `Registration.EphemeralResources()`, not its result. `Metadata` must set `TypeName` to the intended Terraform type. Reject empty names and duplicate ephemeral names across all services in the same provider mode. A managed resource or data source with the same name is not a duplicate.
- Rule: Configure the receiver that runs `Open`. When `Open` needs an Azure client, trace the provider data through `Configure` to the configured operation client under [IMPL-WF-006A].
- Rule: Include `website/docs/ephemeral-resources/` documentation and acceptance tests under [TEST-WF-004].
- **Provenance**: Inferred maintainer convention.
- **Evidence**:
  - The [AzureRM interface][ephemeral-sdk] requires configuration. The Framework [indexes factories by type name][ephemeral-names] and [configures the instance before opening it][ephemeral-open].
  - The [service registration][ephemeral-registration] references the [factory in the resource package][ephemeral-factory]. The [ephemeral reference page][ephemeral-docs] documents that type. Keeping implementation and tests in resource packages is a toolkit safeguard so package-scoped checks cover the intended operation.

<!-- Contract Rule References -->

[IMPL-WF-001D]: ./IMPL-WF-001D.md#impl-wf-001d
[IMPL-WF-006A]: ./IMPL-WF-006A.md#impl-wf-006a
[TEST-WF-004]: ../testing/TEST-WF-004.md#test-wf-004

<!-- Cross-Document Section Anchors -->

[impl-ephemeral]: ../../companions/implementation/implementation-ephemeral.md#impl-ephemeral

<!-- External Sources and Examples -->

[ephemeral-docs]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/website/docs/ephemeral-resources/key_vault_secret.html.markdown
[ephemeral-factory]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/keyvault/resources/key_vault_secret/ephemeral.go
[ephemeral-names]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-framework/internal/fwserver/server_ephemeralresources.go#L58-L94
[ephemeral-open]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-framework/internal/fwserver/server_openephemeralresource.go#L63-L101
[ephemeral-registration]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/keyvault/registration.go
[ephemeral-sdk]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/sdk/ephemeral_resource.go#L14-L32

<!-- IMPL-WF-004-EOF -->
