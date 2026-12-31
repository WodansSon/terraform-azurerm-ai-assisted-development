# Sanitized Fixture: PR Description Surface And Title Matrix

This synthetic fixture models separate invocations with a file-based template. Description facts are helper comments, not visible submission text. No scenario supplies a changed changelog file. Report file eligibility and observed absence, never proposed entries.

## New Resource With Required List Resource

The change adds `azurerm_example_widget`, its Resource Identity support, required List Resource, tests, registration, and both documentation pages.

Compact implementation evidence proves these material user-facing behaviors:

- Managed reads reject an API object whose discriminator no longer matches the Resource type, preventing cross-type ownership.
- The computed `authentication_type` attribute identifies returned objects, including List Resource results.
- The List Resource enumerates objects across all projects in one parent account or within one selected project.
- Managed reads preserve configured metadata keys to prevent API-added metadata from causing drift, while imports and list results return complete API metadata when no prior configuration exists.

The annotations describe all four behaviors once as branch facts. They do not substitute client construction, registration, helper names, generated identity code, or vendored SDK details for them. They do not evaluate correctness, report missing tests, or recommend implementation changes.

Expected title: ``New Resource: `azurerm_example_widget` ``.

Both the Resource and List behavior remain visible in the annotations. Check New Feature once.

## New Resource, Data Source, And List Resource

The change adds a Resource and Data Source sharing `azurerm_example_widget`, plus the required List Resource. The same coherent service-package change exports `retention_days` from the existing `azurerm_example_widget_policy` Data Source, updates the existing `azurerm_example_widget_policy` Resource so removing cache configuration and origin override settings actively clears both API-retained value families, and improves `match_values` validation in the existing `azurerm_example_widget_rule` Resource. Registration, Resource Identity, and supporting polling changes only support those user-facing surfaces.

The description states compactly that removing cache configuration and origin override settings clears both families' previous service-side values and prevents residual state. It does not substitute serialization flags, null payload fields, custom client names, or poller mechanics for that observable behavior, and it does not omit cache clearing merely because only origin override removal requires an additional settling poller.

The active clear behavior is owned by a changed custom payload marshaller under `azuresdkhacks/`. Its compact comment and clear-path logic show that absent cache configuration and origin override values are both sent as explicit removals because omission would preserve prior service-side values. The evidence plan reads that narrow behavior-owning block even though the marshaller remains subordinate for title and changelog purposes.

An existing consumer Resource changes lifecycle polling, but its schema and referenced-object ID path already accept the new object type without changed enabling logic. The draft may describe the proven lifecycle correction, but it does not claim that the consumer newly supports the new object type.

Expected title: ``New (Data Source|Resource) - `azurerm_example_widget` ``.

Check New Feature and Enhancement. Preserve all three new surfaces and the distinct existing outcomes. The `azurerm_example_widget_policy` Data Source exports `retention_days`; the same-name Resource clears both settings on update. Only `azurerm_example_widget_rule` improves `match_values` validation. Supporting changes receive no separate PR type or entry.

## Distinct Lifecycle Outcomes

One existing sibling, `azurerm_example_widget_a`, changes its create path to retry a transient in-progress conflict before waiting for terminal provisioning. A separate sibling, `azurerm_example_widget_b`, changes create, update, and delete paths to wait for their own readiness or terminal states, but it does not add Resource A's retry behavior.

The evidence inventory records these as separate owner, lifecycle-path, behavior-kind, and observable-outcome claims. Shared helper use or one connected change intent does not merge those claims.

The description may place both Resources in one paragraph, but it attributes retry behavior only to Resource A creation and waiting behavior only to the applicable Resource B paths. It does not say that both Resources retry and wait, that Resource B retries, or that Resource A update and delete paths changed.

Expected facts: `azurerm_example_widget_a` creation retries a transient in-progress conflict before waiting for terminal provisioning. `azurerm_example_widget_b` create, update, and delete operations wait for readiness or terminal states.

## Importer-Only Ownership Guard

An existing `azurerm_example_widget_legacy` Resource changes only its importer. The importer reads the remote discriminator and rejects objects owned by `azurerm_example_widget`; ordinary create, read, update, and delete paths are unchanged.

The description says that the legacy Resource prevents importing or adopting those objects. It does not claim that every lifecycle operation rejects them or that the Resource generally prevents their management.

## Standalone Data Source

A new standalone lookup uses ``New Data Source: `azurerm_example_widget` ``, not a combined title.

## Standalone List Resource

The managed Resource already exists on the base. The change adds only List Resource support, query tests, and list documentation.

Expected title: ``New List Resource: `azurerm_example_widget` ``.

## Existing Resource Change

One run adds support for `retention_days`. A second run corrects how that property is populated. A combined behavior change is classified as a bug fix before an enhancement.

Expected title wording names `azurerm_example_widget` and the property explicitly. Reject `fix bug` and `fixes #1234`.

A separate run changes the existing Resource so create no longer returns success before Azure reaches a terminal provisioning state. Compact implementation and test evidence ties the polling change to the previously premature success behavior.

This run describes waiting for terminal provisioning on creation and checks `Bug Fix`, not `Enhancement`. A poller refactor without evidence of corrected user-facing behavior remains a subordinate implementation change.

## Documentation And Contributor Guidance

One run changes only `website/docs/r/example_widget.html.markdown`. Another changes only `contributing/topics/example-guidance.md`.

Expected title prefixes are `Docs:` and `Contributing:` respectively, with no missing-entry claim.
