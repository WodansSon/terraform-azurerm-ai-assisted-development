# Managed resource migration examples

This companion illustrates the [resource migration contract](../../contracts/resource-migration.md). The contract takes precedence. The examples illustrate possible evidence, not actual test results.

Read this guide to EOF and verify `RESOURCE-MIGRATION-EOF` as the final marker. Stop on an incomplete read or marker mismatch.

<a name="migration-classify"></a>

## Classify or migrate

For `/aztf-migrate azurerm_example check eligibility only`, [classification][MIG-WF-001] ends with the evidence and selected mode or stop reason. No files change and no tests run. An explicit request for a supported migration proceeds to the [baseline][MIG-WF-002] subject to the checkout's approvals.

Suppose `/aztf-migrate azurerm_example layout only` resolves to a service-root implementation. The PR opened on May 1. Its May 3 review snapshot shows the same registered flat resource. The service moved on May 8. Both historical checks pass. Compare these alternatives:

- The PR opened on May 1 but first added this resource on May 10. Stop: the implementation came after the move.
- Only the PR creation date and today's files are available. Stop and identify the missing earlier PR revision. A different service's move date cannot establish the cutoff.
- The same eligible flat target is submitted for a combined move and SDK conversion. Stop rather than silently choosing either change.

Suppose the developer fixed Update to send explicit `false` locally and added an untracked regression test. The migration carries both into the destination package. [Verification][MIG-WF-004] checks the same input and relocated test, not the old behavior at `HEAD`. The fix is not a migration change. If a destination file already contains conflicting work, stop before replacing it.

## Flat untyped to packaged untyped

For the eligible historical PR above, suppose `SupportedResources()` maps `azurerm_example` to the service's `resourceExample()`. Move its callbacks and tests to `resources/example/`. Export the [packaged factory][impl-untyped-resource] from `resource.go` and update the service map:

```diff
- "azurerm_example": resourceExample(),
+ "azurerm_example": example.RegisterResource(),
```

Keep untyped service membership. Rebind the existing List's schema and result construction to the [untyped parent][impl-list-binding]. If Create explicitly called Read with a two-minute override after a successful wait, verify one such call still runs with that override and propagates failure. Replacing it with an automatic wrapper refresh or introducing `ModelObject()` would change SDKs. A subsequent layout-only request is not permission to convert the packaged factory.

## Untyped to packaged typed

Suppose `/aztf-migrate azurerm_example` resolves to `example.RegisterResource()` in `resources/example/`. `SupportedDataSources()` also contains `azurerm_example`, but only in the current major. Convert the managed factory in place. The [registration example][migration-registration] replaces only the managed entry with `example.Resource{}` in `Resources()`, keeping `ResourceType()` equal to `azurerm_example`. The gated lookup still needs untyped service membership even when the next-major maps are empty. An existing List now binds to the [typed parent][impl-list-binding]. Its name alone would not prove that it stopped calling the old factory.

<a name="migration-callback"></a>

### From the original callback to a verification plan

Suppose the old Create checks for an existing object, writes it, records its ID, waits for readiness and returns the result of Read. The [typed implementation][impl-resource-package] changes who calls Read, not which object needs refreshing. A [baseline][MIG-WF-002] and [mapping][MIG-WF-003] for this path might look like this:

| Input or event | Original result | Destination and check |
| --- | --- | --- |
| GET finds the target before Create | Import required, no write | Keep the guard. Check that no create request or success refresh follows. |
| Write succeeds but readiness fails | ID retained, failure returned | Retain the ID write and readiness wait. Trace the wrapper's error path: no lifecycle Read. |
| Write and wait succeed | One explicit refresh with its own Read timeout | Return success after the wait. Trace the [wrapper handoff][impl-create-handoff] to one Read using the remaining Create budget. Record the handoff and deadline change as an SDK adaptation. |
| Read fails after success | Failure reaches Terraform | Follow the wrapper's return value. A successful write alone does not establish success. |

A second lifecycle Read inside a helper is a regression. The initial GET and the separate readiness check are not duplicate refreshes. If the original callback selected the Update timeout for Create, identical defaults could mask a difference. Compare distinct overrides and seek a decision if the old behavior conflicts with the required mapping.

<a name="migration-typed-move"></a>

## Flat typed to packaged typed

For the same eligible history, suppose `Resources()` already returns `ExampleResource{}` declared in the service package. The [typed move][migration-package-move] replaces that entry with `example.Resource{}` and moves the implementation and its tests. Both receivers return `azurerm_example`. The AzureRM Typed SDK, importer, schema version and old-state readers are unchanged. A second invocation finds the packaged receiver and makes no edits.

Suppose Create and Update both call `expandSettings` and a flat lookup shares the Read flattener. In this example the expander moves with both callers. The flattener stays in an existing shared package imported by the lookup and the new receiver. The [mapping examples][impl-helpers] show why sharing a conversion does not make Create omission equivalent to Update removal.

| Comparison under [MIG-WF-004] | Evidence for [MIG-WF-005] |
| --- | --- |
| Both revisions omit absent settings on Create and send an empty collection when the last setting is removed on Update. | **Preserved** for those request mappings. Silently omitting the Update clear instead would be a **Regression**. |
| The same invalid name still fails validation in the moved schema. The registered model still decodes the original state key. | **Preserved** for those checks. A renamed Go type alone does not establish a need for a [state upgrade][migration-state]. |
| The old package selector exits successfully but matches no relocated tests. | **Not verified**. Resolve the new package and actual test name. With no permission for a live run, report outstanding acceptance coverage rather than a pass. |

## Affected callers during SDK conversion

Suppose the [inventory][MIG-WF-002] shows that the old resource factory supplies both service registration and an existing List. The [mapping][MIG-WF-003] redirects both to the typed receiver. The [final check][MIG-WF-004] distinguishes these outcomes:

| Evidence after the move | Action |
| --- | --- |
| The List still calls the old factory. | Fix the stale binding first. Deleting the factory would break the List. |
| Both bindings now use the typed receiver. Only the obsolete factory calls the old expander, and the new implementation covers its behavior. | Remove both after confirming no other uses. Delete the old file only if nothing else in it is needed. |
| A current-major lookup still uses the parser, or an acceptance test still uses the old client. | Retain the dependency. The migrated resource was not its last consumer. |
| A validator may be registered by a generator whose inputs could not be verified. | Keep it and report the unresolved registration rather than guessing. |
| A different helper was already unused before the move. | Leave it untouched. |

<a name="migration-list-report"></a>

## List and Resource Identity

The [frozen report][MIG-WF-005] for any mode could contain any of these results. No example adds a new feature.

| Before and after | Result |
| --- | --- |
| An existing List uses the new parent for both schema and result data. Query results retain their IDs, identity keys and state. | **Preserved**. |
| Registration survived but result construction still uses the old factory and loses identity. | **Regression**. Correct the binding and recheck the query. |
| No List. A parent-scoped operation returns the correct child IDs and the resource already implements identity. | **Observation**. A separate List retrofit is feasible without subscription-wide enumeration. |
| Same enumeration, but no identity. | **Observation**. Establish identity support first as part of a separate retrofit. |
| Only parents can be listed. The fixed child can only be retrieved individually at this API version. | **Observation**. Explain the verified limitation, not a request to add a List. |
| Results may include several child types and the discriminator is undocumented. | **Concern**. Verify how to identify this type before recommending a retrofit. |

<a name="migration-client-map"></a>

## Azure client decisions across migration modes

The [configured operation client][impl-clients] determines the Azure SDK decision under [MIG-WF-003], not whether the Terraform receiver moved.

| Evidence | Migration outcome |
| --- | --- |
| The flat typed resource calls a legacy Microsoft ARM client. The configured `ItemsClient` from `hashicorp/go-azure-sdk` supports the same operations at the same API version. | Keep `sdk.Resource` and switch the calls to `exampleclient.From(metadata.Client).ItemsClient`. In the [request comparison][migration-target], provider A and an accepted imported child in B expose an incorrect substitution of A for B. Check the GET and the parent written to state. |
| A packaged untyped resource undergoing SDK conversion reads a versioned child through Kermit. The configured `go-azure-sdk` data plane client supports that operation at the same API version. | Convert the Terraform callbacks and replace the Kermit request. Compare the endpoint, authorization audience, version selection and not-found behavior. Keep the Kermit factory for a lookup that still uses it. |
| A flat typed resource uses Kermit for a data plane operation. The checkout only supports the parent ARM operation in `go-azure-sdk` and permits the existing child call. | Move the typed implementation, retain the child call and report the verified gap. A matching method name on the ARM client is not an equivalent operation. |
| The flat untyped factory already uses `go-azure-sdk`. An authentication helper imports autorest. | Move the callbacks without changing either SDK. The auth import does not make the requests legacy. |
| A Storage data plane operation uses Giovanni alongside an ARM management call. | Keep the supported data plane client. Evaluate the ARM call separately. |
| The only replacement requires a newer API version, or a helper hides which client actually sends the request. | Stop before editing. Identify the separate upgrade decision or trace the helper to its configured client before choosing a replacement. |

<!-- Contract Rule References -->

[MIG-WF-001]: ../../rules/resource-migration/MIG-WF-001.md#mig-wf-001
[MIG-WF-002]: ../../rules/resource-migration/MIG-WF-EVIDENCE.md#mig-wf-002
[MIG-WF-003]: ../../rules/resource-migration/MIG-WF-003.md#mig-wf-003
[MIG-WF-004]: ../../rules/resource-migration/MIG-WF-004.md#mig-wf-004
[MIG-WF-005]: ../../rules/resource-migration/MIG-WF-EVIDENCE.md#mig-wf-005

<!-- Cross-Document Section Anchors -->

[impl-clients]: ../implementation/implementation-clients.md#impl-clients
[impl-create-handoff]: ../implementation/implementation-handoff.md#impl-create-handoff
[impl-helpers]: ../implementation/implementation-guide.md#impl-helpers
[impl-list-binding]: ../implementation/implementation-list.md#impl-list-binding
[impl-resource-package]: ../implementation/implementation-guide.md#impl-resource-package
[impl-untyped-resource]: ../implementation/implementation-guide.md#impl-untyped-resource
[migration-package-move]: ../implementation/migration-guide.md#migration-package-move
[migration-registration]: ../implementation/migration-guide.md#migration-registration
[migration-state]: ../implementation/migration-guide.md#migration-state
[migration-target]: ../implementation/migration-guide.md#migration-target

<!-- RESOURCE-MIGRATION-EOF -->
