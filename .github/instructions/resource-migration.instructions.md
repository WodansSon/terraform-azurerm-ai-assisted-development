---
applyTo: ".github/skills/resource-migration/SKILL.md"
description: "Worked comparisons for converting an untyped managed resource or moving a flat typed resource."
---

# Managed resource migration examples

This guide is a companion to the [resource migration contract](./resource-migration-compliance-contract.instructions.md). The contract takes precedence. The examples illustrate possible evidence, not actual test results.

Read this guide to EOF and verify `RESOURCE-MIGRATION-EOF` as the final marker. Stop on an incomplete read or marker mismatch.

## Classify or migrate

For `/aztf-migrate azurerm_example check eligibility only`, [classification][MIG-WF-001] ends with the registration evidence and selected mode for an eligible resource. No files change and no tests run. For `/aztf-migrate azurerm_example`, the same classification leads to the [baseline][MIG-WF-002] and migration subject to the checkout's approvals.

Suppose the developer fixed Update to send explicit `false` locally and added an untracked regression test. The migration carries both into the destination package. [Verification][MIG-WF-004] checks the same input and relocated test, not the old behavior at `HEAD`. The fix is not a migration change. If a destination file already contains conflicting work, stop before replacing it.

## Untyped to packaged typed

Suppose `/aztf-migrate azurerm_example` resolves to an entry in `SupportedResources()`. `SupportedDataSources()` also contains `azurerm_example`, but only in the current major. The two registrations have different kinds. Under [MIG-WF-001], the managed factory determines the mode.

| Starting factory | Destination in the service's `Resources()` | Implementation and tests |
| --- | --- | --- |
| `resourceExample()` at the service root | `example.Resource{}` | Move to `resources/example/` and convert there. |
| `example.RegisterResource()` in `resources/example/` | `example.Resource{}` | Convert in place. No second package or nested `resources/` directory. |

In both variants `ResourceType()` returns `azurerm_example`. The [registration example][migration-registration] shows how to replace only the managed entry. The gated lookup still needs untyped service membership even when the next-major maps are empty. An existing List now binds to the [typed parent][impl-list-binding]. Its name alone would not prove that it stopped calling the old factory.

### From the original callback to a verification plan

Suppose the old Create checks for an existing object, writes it, records its ID, waits for readiness and returns the result of Read. The [typed implementation][impl-resource-package] changes who calls Read, not which object needs refreshing. A [baseline][MIG-WF-002] and [mapping][MIG-WF-003] for this path might look like this:

| Input or event | Original result | Destination and check |
| --- | --- | --- |
| GET finds the target before Create | Import required, no write | Keep the guard. Check that no create request or success refresh follows. |
| Write succeeds but readiness fails | ID retained, failure returned | Retain the ID write and readiness wait. Trace the wrapper's error path: no lifecycle Read. |
| Write and wait succeed | One explicit refresh with its own Read timeout | Return success after the wait. Trace the [wrapper handoff][impl-create-handoff] to one Read using the remaining Create budget. Record the handoff and deadline change as an SDK adaptation. |
| Read fails after success | Failure reaches Terraform | Follow the wrapper's return value. A successful write alone does not establish success. |

A second lifecycle Read inside a helper is a regression. The initial GET and the separate readiness check are not duplicate refreshes. If the original callback selected the Update timeout for Create, identical defaults could mask a difference. Compare distinct overrides and seek a decision if the old behavior conflicts with the required mapping.

## Flat typed to packaged typed

Here `Resources()` already returns `ExampleResource{}` declared in the service package. The [typed move][migration-package-move] replaces that entry with `example.Resource{}` and moves the implementation and its tests. Both receivers return `azurerm_example`. The AzureRM Typed SDK, importer, schema version and old-state readers are unchanged. A second invocation finds the packaged receiver and makes no edits.

Suppose Create and Update both call `expandSettings` and a flat lookup shares the Read flattener. In this example the expander moves with both callers. The flattener stays in an existing shared package imported by the lookup and the new receiver. The [mapping examples][impl-helpers] show why sharing a conversion does not make Create omission equivalent to Update removal.

| Comparison under [MIG-WF-004] | Evidence for [MIG-WF-005] |
| --- | --- |
| Both revisions omit absent settings on Create and send an empty collection when the last setting is removed on Update. | **Preserved** for those request mappings. Silently omitting the Update clear instead would be a **Regression**. |
| The same invalid name still fails validation in the moved schema. The registered model still decodes the original state key. | **Preserved** for those checks. A renamed Go type alone does not establish a need for a [state upgrade][migration-state]. |
| The old package selector exits successfully but matches no relocated tests. | **Not verified**. Resolve the new package and actual test name. With no permission for a live run, report outstanding acceptance coverage rather than a pass. |

## Affected callers in either mode

Suppose the [inventory][MIG-WF-002] shows that the old resource factory supplies both service registration and an existing List. The [mapping][MIG-WF-003] redirects both to the typed receiver. The [final check][MIG-WF-004] distinguishes these outcomes:

| Evidence after the move | Action |
| --- | --- |
| The List still calls the old factory. | Fix the stale binding first. Deleting the factory would break the List. |
| Both bindings now use the typed receiver. Only the obsolete factory calls the old expander, and the new implementation covers its behavior. | Remove both after confirming no other uses. Delete the old file only if nothing else in it is needed. |
| A current-major lookup still uses the parser, or an acceptance test still uses the old client. | Retain the dependency. The migrated resource was not its last consumer. |
| A validator may be registered by a generator whose inputs could not be verified. | Keep it and report the unresolved registration rather than guessing. |
| A different helper was already unused before the move. | Leave it untouched. |

## List and Resource Identity

The [frozen report][MIG-WF-005] for either mode could contain any of these results. No example adds a new feature.

| Before and after | Result |
| --- | --- |
| An existing List uses the new parent for both schema and result data. Query results retain their IDs, identity keys and state. | **Preserved**. |
| Registration survived but result construction still uses the old factory and loses identity. | **Regression**. Correct the binding and recheck the query. |
| No List. A parent-scoped operation returns the correct child IDs and the resource already implements identity. | **Observation**. A separate List retrofit is feasible without subscription-wide enumeration. |
| Same enumeration, but no identity. | **Observation**. Establish identity support first as part of a separate retrofit. |
| Only parents can be listed. The fixed child can only be retrieved individually at this API version. | **Observation**. Explain the verified limitation, not a request to add a List. |
| Results may include several child types and the discriminator is undocumented. | **Concern**. Verify how to identify this type before recommending a retrofit. |

## Azure client decisions in either mode

The [configured operation client][impl-clients] determines the Azure SDK decision under [MIG-WF-003], not whether the Terraform receiver moved.

| Evidence | Migration outcome |
| --- | --- |
| The flat typed resource calls a legacy Microsoft ARM client. The configured `ItemsClient` from `hashicorp/go-azure-sdk` supports the same operations at the same API version. | Keep `sdk.Resource` and switch the calls to `exampleclient.From(metadata.Client).ItemsClient`. In the [request comparison][migration-target], provider A and an accepted imported child in B expose an incorrect substitution of A for B. Check the GET and the parent written to state. |
| An untyped resource reads a versioned child through Kermit. The configured `go-azure-sdk` data plane client supports that operation at the same API version. | Convert the Terraform callbacks and replace the Kermit request. Compare the endpoint, authorization audience, version selection and not-found behavior. Keep the Kermit factory for a lookup that still uses it. |
| A flat typed resource uses Kermit for a data plane operation. The checkout only supports the parent ARM operation in `go-azure-sdk` and permits the existing child call. | Move the typed implementation, retain the child call and report the verified gap. A matching method name on the ARM client is not an equivalent operation. |
| The untyped factory already uses `go-azure-sdk`. An authentication helper imports autorest. | Convert the Terraform callbacks, not the Azure client. The auth import does not make the requests legacy. |
| A Storage data plane operation uses Giovanni alongside an ARM management call. | Keep the supported data plane client. Evaluate the ARM call separately. |
| The only replacement requires a newer API version, or a helper hides which client actually sends the request. | Stop before editing. Identify the separate upgrade decision or trace the helper to its configured client before choosing a replacement. |

<!-- Contract Rule References -->

[MIG-WF-001]: ./resource-migration-compliance-contract.instructions.md#mig-wf-001
[MIG-WF-002]: ./resource-migration-compliance-contract.instructions.md#mig-wf-002
[MIG-WF-003]: ./resource-migration-compliance-contract.instructions.md#mig-wf-003
[MIG-WF-004]: ./resource-migration-compliance-contract.instructions.md#mig-wf-004
[MIG-WF-005]: ./resource-migration-compliance-contract.instructions.md#mig-wf-005

<!-- Cross-Document Section Anchors -->

[impl-clients]: ./implementation-guide.instructions.md#impl-clients
[impl-create-handoff]: ./implementation-guide.instructions.md#impl-create-handoff
[impl-helpers]: ./implementation-guide.instructions.md#impl-helpers
[impl-list-binding]: ./implementation-guide.instructions.md#impl-list-binding
[impl-resource-package]: ./implementation-guide.instructions.md#impl-resource-package
[migration-package-move]: ./migration-guide.instructions.md#migration-package-move
[migration-registration]: ./migration-guide.instructions.md#migration-registration
[migration-state]: ./migration-guide.instructions.md#migration-state
[migration-target]: ./migration-guide.instructions.md#migration-target

<!-- RESOURCE-MIGRATION-EOF -->
