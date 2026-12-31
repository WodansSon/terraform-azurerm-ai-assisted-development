# Service packages, existing resources and List queries

This companion illustrates the [implementation contract](../../contracts/implementation.md).

When selected, read this guide to EOF and verify `IMPLEMENTATION-LIST-EOF` as the final marker. Stop if either check fails.

### Codebase Orientation and Build Context

- When explaining provider directory layout, service-package boundaries, or typed-versus-untyped implementation choices, align the explanation to the upstream high-level overview rather than inventing local package terminology.
- When explaining terms such as `Service Package`, `Typed Resource`, `Typed Plugin SDK`, `Resource ID Parser`, or `Terraform Managed Resource ID`, use the upstream glossary definitions consistently.
- When a contributor asks how to build the provider locally, treat the upstream building guide as the canonical entry point for the current build flow rather than inventing repo-specific build commands.

### Extending Existing Resources and Data Sources

- When adding a managed argument, map Create and Read, then check [which changes Update handles][impl-replacement]. Map computed-only results on Read.
- When extending an existing resource or data source, do not reorder untouched existing schema or model properties in the same PR just to improve local ordering or style. Keep the functional addition isolated and do any ordering cleanup in a separate follow-up PR.
- Treat default-value changes and property renames as breaking-change-sensitive work. Review the breaking-change guidance before changing defaults, Optional/Computed behavior, or public property names.
- For data sources, add new computed attributes in canonical order, set them explicitly in Read, check the [lookup result][tests-lookup] under [TEST-PATTERN-015], and update docs last.
- For resources, new optional properties usually belong in an existing non-basic or complete test; new required properties must be reflected across existing configs.

### Service Packages, Features Block Changes, and List Resources

- For a new service, follow the [provider registration and generation example][impl-registration].
- For a new provider feature, follow the setting through `internal/features`, `internal/provider`, `internal/provider/framework` and the target resource. Under [IMPL-TEST-003], compare [configuration and resource coverage][tests-feature-flags] with routine use of an existing feature.
- For new managed resources, check [List support][impl-list-support] alongside the identity and documentation obligations under [IMPL-WF-002] and [IMPL-WF-003].
- For an existing parent, apply [IMPL-WF-002A] to the retrofit, including Terraform 1.14 query tests and List docs. Check [query scope][impl-list-scope] separately from registration.
- For [IMPL-WF-004], follow the [ephemeral factory][impl-ephemeral] to the resource package. Check the ephemeral page under `website/docs/ephemeral-resources/` and the [Terraform 1.10 tests][tests-specialized] under [TEST-WF-004].
- For [IMPL-WF-004A], follow the [Action factory][impl-actions] through `Metadata` and `Configure` to `Invoke`, its invocation tests and the documented Action.
- For [IMPL-WF-005], follow the [provider factory][impl-functions] from the unqualified name through the signature and result to the Terraform call in tests and documentation.

<a name="impl-list-support"></a>

#### Checking List support

For [IMPL-WF-002], compare the managed ID and Read path with the target API version's collection operations and result models. For example:

- **Parent-scoped collection:** Read addresses `parents/{parent}/items/{item}`. The API lists items under one parent and returns their IDs. This supports a [parent-only query][impl-list-scope] even without a subscription-wide List.
- **Fixed child:** Read addresses `parents/{parent}/settings/default`. The API exposes one configuration per parent, only by Get. The SDK's List returns parents, not configurations. A PR explanation could say: "The API only retrieves the fixed settings object by parent ID. It cannot enumerate settings objects. Please apply `list-not-supported` for this resource."
- **Uncertain result type:** A collection returns several types of child, but the available model does not establish whether it includes the managed type. Check the response IDs and discriminator for that API version before deciding. A method named `List` alone answers neither question.

For a new parent-scoped item, include the primary page and the List page under [IMPL-WF-003]. For the new fixed child with an approved List exception, keep the primary page and identity; omit only the List deliverables. Adding the parent-scoped query to an existing resource instead is a [retrofit][impl-decisions] under [IMPL-WF-002A].

<a name="impl-list-binding"></a>

#### Binding a List to its managed resource

The [Framework registration][impl-framework-services] returns `item.ListResource{}` in both examples. Under [IMPL-WF-002E], trace `Metadata` and `ResourceFunc()` separately. The wrapper takes both the state and identity schemas from `ResourceFunc()`. These excerpts omit the `List` operation.

**Typed parent:** `Resources()` returns `item.Resource{}`. In the `item` package:

```go
func (ListResource) Metadata(_ context.Context, _ resource.MetadataRequest, response *resource.MetadataResponse) {
	response.TypeName = Resource{}.ResourceType()
}

func (ListResource) ResourceFunc() *pluginsdk.Resource {
	return sdk.WrappedResource(Resource{})
}
```

**Untyped parent:** `SupportedResources()` maps `azurerm_example_item` to `item.RegisterResource()`. Reuse the parent name constant and constructor in the same package without converting the parent:

```go
func (ListResource) Metadata(_ context.Context, _ resource.MetadataRequest, response *resource.MetadataResponse) {
	response.TypeName = itemResourceName
}

func (ListResource) ResourceFunc() *pluginsdk.Resource {
	return RegisterResource()
}
```

<a name="impl-list-scope"></a>

#### List query scope

After [checking the managed parent][impl-list-binding], compare the query inputs with the operations that can enumerate it under [IMPL-WF-002E].

- **Subscription and resource group:** With `sdk.DefaultListModel`, start from `metadata.SubscriptionId`, use a supplied `subscription_id` instead, then select the group operation when `resource_group_name` is set. Check the actual SDK signatures: `ListComplete` does not identify a scope by name.
- **Parent only:** For a hierarchy of group, collection, parent and item, `ListResourceConfigSchema` exposes a required `parent_id` with the matching validator, not the default subscription and group fields or a collection ID. After checking configuration decoding diagnostics, the request can look like this:

```go
parent, err := items.ParseParentID(data.ParentId.ValueString())
if err != nil {
	sdk.SetResponseErrorDiagnostic(stream, "parsing parent ID", err)
	return
}
page, err := client.ListByParentComplete(ctx, *parent)
if err != nil {
	sdk.SetResponseErrorDiagnostic(stream, "listing items", err)
	return
}
```

For each entry in `page.Items`, parse the Azure ID **insensitively**, unlike the configured parent ID. Create fresh resource data, set the ID and use the [shared mapping and identity writer][impl-read-identity] before `sdk.EncodeListResult`. Follow [IMPL-WF-010] for deferred calls, fatal diagnostics and `push` returning false.

Consider two parents in the same group, each with an item named `example`:

- **Parent-only API:** A query for the first parent that discovers every parent in the group and returns both items has the wrong scope, even if both identities are correct. If the first item's summary also lacks a requested `location` that only `Get` returns, fixing the filter alone leaves state incomplete. Fetch the detail with a live context using the original deadline before flattening.
- **Group listing supported:** A query for the whole group can correctly return both items. If both summaries supply all requested fields, neither a required parent ID nor a per-item `Get` is justified.

Official upstream references:

- `https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/building-the-provider.md`
- `https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-feature.md`
- `https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-list-resource.md`
- `https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-fields-to-resource.md`
- `https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-fields-to-data-source.md`
- `https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-service-package.md`
- `https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/high-level-overview.md`
- `https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/reference-glossary.md`
- `https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-resource-ids.md`

---

<!-- Contract Rule References -->

[IMPL-TEST-003]: ../../rules/implementation/IMPL-TEST-003.md#impl-test-003
[IMPL-WF-002]: ../../rules/implementation/IMPL-WF-002.md#impl-wf-002
[IMPL-WF-002A]: ../../rules/implementation/IMPL-WF-002A.md#impl-wf-002a
[IMPL-WF-002E]: ../../rules/implementation/IMPL-WF-002E.md#impl-wf-002e
[IMPL-WF-003]: ../../rules/implementation/IMPL-WF-003.md#impl-wf-003
[IMPL-WF-004]: ../../rules/implementation/IMPL-WF-004.md#impl-wf-004
[IMPL-WF-004A]: ../../rules/implementation/IMPL-WF-004A.md#impl-wf-004a
[IMPL-WF-005]: ../../rules/implementation/IMPL-WF-005.md#impl-wf-005
[IMPL-WF-010]: ../../rules/implementation/IMPL-WF-010.md#impl-wf-010
[TEST-PATTERN-015]: ../../rules/testing/TEST-PATTERN-015.md#test-pattern-015
[TEST-WF-004]: ../../rules/testing/TEST-WF-004.md#test-wf-004

<!-- Internal Section Anchors -->

[impl-list-binding]: #impl-list-binding
[impl-list-scope]: #impl-list-scope
[impl-list-support]: #impl-list-support

<!-- Cross-Document Section Anchors -->

[impl-actions]: ./implementation-actions.md#impl-actions
[impl-decisions]: ./implementation-guide.md#impl-decisions
[impl-ephemeral]: ./implementation-ephemeral.md#impl-ephemeral
[impl-framework-services]: ./implementation-guide.md#impl-framework-services
[impl-functions]: ./implementation-functions.md#impl-functions
[impl-read-identity]: ./implementation-identity.md#impl-read-identity
[impl-registration]: ./implementation-guide.md#impl-registration
[impl-replacement]: ./implementation-diff.md#impl-replacement
[tests-feature-flags]: ../testing/testing-features.md#tests-feature-flags
[tests-lookup]: ../testing/testing-lookup.md#tests-lookup
[tests-specialized]: ../testing/testing-specialized.md#tests-specialized

<!-- IMPLEMENTATION-LIST-EOF -->
