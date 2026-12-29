---
name: resource-implementation
user-invocable: false
description: Implement or modify AzureRM managed resources, data sources, list resources, ephemeral resources, Actions and provider-defined functions. Use for new provider surfaces and changes to schema or lifecycle logic.
---

# AzureRM Resource Implementation (Provider Patterns)

## Canonical sources of truth (contract-driven)

When implementing or modifying provider code under `internal/**`, use `.github/instructions/implementation-compliance-contract.instructions.md` as the single source of truth for:

- canonical sources and precedence
- implementation compliance requirements
- `IMPL-*` rule families

Do not treat this skill as a second independent compliance source.

## Mandatory: read the entire skill

Read this skill to EOF and verify `RESOURCE-IMPLEMENTATION-SKILL-EOF` as the final marker. A partial read or incorrect final HTML comment fails preflight.

## Preflight checklist

Before editing code with this skill, complete this checklist:

- [ ] I have read `.github/instructions/implementation-compliance-contract.instructions.md` to EOF and verified `IMPLEMENTATION-CONTRACT-EOF` before applying the relevant `IMPL-*` rules.
- [ ] When selecting, adding or changing tests, I have read `.github/instructions/testing-compliance-contract.instructions.md` to EOF and verified `TESTING-CONTRACT-EOF`.
- [ ] I have checked registration to distinguish a new Terraform type from maintenance or migration, selected the SDK and package layout for each resource or data source under `IMPL-WF-001` through `IMPL-WF-001B`, then checked pattern applicability and any exception under `IMPL-EVID-002`.
- [ ] For each affected surface I have identified its provider registration path under `IMPL-WF-001D` and, for Azure calls, checked the operation SDK and configured client under `IMPL-WF-006A`.
- [ ] For new, changed or migrated mappings and plan checks, I have traced the callers and selected the existing or intended helper owner under `IMPL-WF-001C`.
- [ ] For affected plan checks, I have identified the inputs each decision needs and, for migrations, the original outcomes to preserve under `IMPL-SCHEMA-013`.
- [ ] I have read each selected companion to EOF and verified its final marker (uppercase filename without `.instructions.md`, followed by `-EOF`).

If preflight is incomplete, do not proceed with implementation work.

## Companion guidance

Select only the guides needed for the task from the contract's companion list, including:

- `.github/instructions/implementation-guide.instructions.md`
- [Migration guide][migration-matrix] for layout moves, SDK conversions, client or dependency changes affecting managed targets, state upgrades and breaking changes
- [API evolution guide][api-versions] for service API upgrades and preview API exceptions (`IMPL-WF-006`)
- `.github/instructions/azure-patterns.instructions.md`
- `.github/instructions/schema-patterns.instructions.md`
- [Error patterns][errors-operation] for changed diagnostics
- [Troubleshooting][troubleshoot-provider] for runtime diagnosis
- [Performance][perf-parallelism] for concurrency and batching
- `.github/instructions/provider-guidelines.instructions.md`
- `.github/instructions/code-clarity-enforcement.instructions.md`

For legacy polling migrations under `internal/**/*.go`, also use:

- `.github/skills/custom-poller-migration/SKILL.md`

For unit-test authoring or repairs, read `.github/skills/unit-testing/SKILL.md` to EOF and verify `UNIT-TESTING-SKILL-EOF`. Complete its preflight before editing tests. Planning coverage alone does not invoke the specialist.

## Scope

Intended for use with the HashiCorp `terraform-provider-azurerm` repository (Go code under `internal/`).

Use this skill when implementing or modifying AzureRM provider code under `internal/`, especially when:

- adding or maintaining a resource, data source, list query, ephemeral resource, Action or provider-defined function
- updating schema fields or validation
- working with Azure PATCH behavior / residual state
- wiring up CRUD operations and polling

## Verification (assistant response only)

When (and only when) this skill is invoked, the assistant MUST append the following line to the end of the assistant's final response:

Skill used: resource-implementation

Rules:
- Do NOT write this marker into any repository file (docs, code, generated files).
- When using multiple skills, include each once in first-use order in one final footer. For documentation edits follow [documentation verification][docs-verification].
- Do NOT emit the marker in intermediate/progress updates; only in the final response.

## Template tokens (placeholders)

When you need a placeholder in examples or guidance, always use the explicit token format `{{TOKEN_NAME}}`.

Rules:
- Use ALL-CAPS token names with underscores (for example `{{RESOURCE_NAME}}`, `{{API_VERSION}}`).
- Do not use ambiguous placeholders like `<name>` or `...`.
- Do not leave tokens in final repository output; tokens are for skill guidance/examples only.
- If any `{{...}}` token would appear in final output, replace it before responding.

## Default approach

- For each new ordinary resource or data source, apply `IMPL-WF-001` before choosing the [managed resource][impl-resource-package] or [data source][impl-data-sources] package under `IMPL-WF-001B`. For maintenance or migration, identify what to preserve under `IMPL-WF-001A`. For a managed resource conversion, resolve the destination under `IMPL-WF-001B` before generating the receiver, registration and tests.
- For each [implementation model][impl-model], follow the concrete registration or intended interface to the relevant operation. Compare the [provider registration][impl-registration] before and after the change, including generated entries and any mode gates.

## Workflow (recommended)

- For a reported failure, establish the active build and failing phase under `IMPL-EVID-003` before changing behavior. Distinguish CLI selection from an acceptance runner's provider setup.

- Find similar existing implementations:
   - Select a sibling only after resolving the target's SDK model and package layout.
   - Apply `IMPL-EVID-002` to each behavior being reused. Trace the target operation before adopting a sibling's assumptions. Explain any necessary exception in the mapping decisions and identify unresolved constraints before changing behavior.
   - Check [variant constraints][impl-variants] under `IMPL-SCHEMA-001` before reusing a sibling's schema, validation or tests.

- For surfaces that call Azure, confirm API model structure before mapping fields:
   - Identify the target method, plane, eligible SDK and API version. Under `IMPL-WF-006A`, match the [configured operation client][impl-clients] to the service's generated helper, aggregate getter and actual constructor assignment. Check the callback or configured receiver supplies that client. Follow new helper dependencies to their imports.
   - Do not guess types or required properties.
   - When needed, inspect the Azure SDK model structs or the provider’s generated clients.

- Before proposing a new argument, block or resource, apply `IMPL-WF-009` to the [resource boundary][schema-boundary]. Explain which operations belong to the parent, an independent object or an association. For links, check permissions and trace attach and detach order with both endpoints. Identify unresolved ownership before selecting a schema. Do not expand an agreed change into a migration.

- New managed-resource workflow expectations:
   - Plan identity, listing and documentation under `IMPL-WF-002` and `IMPL-WF-003`. [Check List support][impl-list-support] for each new managed type. For a verified limitation, supply the reason and exception request for the PR even before it exists.

- Typed and untyped managed targets:
   - Under `IMPL-SCHEMA-006B`, trace the [saved or imported ID][impl-read-scope] through affected requests, parent construction and final state writes. Check distinct provider, inherited and linked scopes where applicable. For a refactor or SDK change, compare [both request builders][migration-target] with the same inputs, including unchanged callers.

- New or changed managed Create paths:
   - Resolve the [typed Create default][impl-create-timeout] under `IMPL-WF-007A` or the [untyped Create default and selector][impl-untyped-create-timeout] under `IMPL-WF-007B`. For untyped maintenance, compare distinct operation overrides and verify cancellation is released. Trace shorter and longer overrides and cancellation through the callback, helpers, waits and follow-up work under `IMPL-WF-007`.
   - For new typed resources and explicit Typed SDK conversions, trace [Create inputs][impl-create-inputs] under `IMPL-WF-001C` from the model tags through any shared decoder to the ID and payload. Verify that a decode error stops Create and identify why any field needs direct access.
   - Apply `IMPL-SCHEMA-001` to [optional Create values][impl-create-presence]. Select the effective value, top-level null check or [guarded traversal][azure-raw-config] from the schema and actual configuration path. Compare the serialized request for omission, explicit zero and a nonzero value where supported.
   - For [collection inputs][impl-collections], apply `IMPL-WF-001C` to the schema and expander together. Where multiple elements are valid, trace two distinct values through serialization and verify their fields, order or membership as applicable.
   - Establish the [configured target][impl-create-scope] under `IMPL-SCHEMA-006A` before selecting the ID constructor. Trace inherited segments and distinguish target overrides from links. Check the SDK path and saved ID with different scope values, including rejection where a restriction is verified.
   - Apply `IMPL-WF-002B` to the [target and any shared checks][impl-import-checks]. Distinguish validation of a parent-created link from a write to the binding. Trace existing, absent and failed lookups with overwrite disabled, then verify which reads remain necessary with overwrite enabled. Establish the reason for any exception.
   - For typed Create, identify the request that creates the object. Inspect its SDK implementation and select the [operation and callback][impl-callback-identity] under `IMPL-WF-002C`, even without Resource Identity. Trace acceptance, polling failure and successful completion with early persistence enabled and disabled.
   - Under `IMPL-WF-007`, trace the SDK wait and any [service readiness check][impl-create-readiness]. Preserve the intended checks, including fresh observations of the same status. Verify that no check replays the write and that request, callback and wait failures stop Create at the failing phase.
   - Follow the registered [handoff to Read][impl-create-handoff] under `IMPL-WF-002F`. Verify one refresh on success and none on Create failure. Check required follow-ups, the deadline selected by the registered Read path and any creation-only outputs through the final state write.

- New or changed typed managed Read paths:
   - Under `IMPL-WF-007A`, verify the [typed Read default][impl-read-timeout] through any factory against the registered type and the provider timeout test. Trace the supplied context, cancellation and failures through each request for refresh, import and post-write Read.
   - Apply `IMPL-WF-002G` to each [lookup and helper][impl-read-absence]. Identify what the ID tracks and which results prove absence. Trace present, missing and failed lookups to the returned error, ID and final state writes. Check any alternate locations or membership search before removing state.
   - Apply `IMPL-WF-002H` to [Read state][impl-read-state]. For new resources and explicit Typed SDK conversions, build fresh output and decode separately only for values that must survive. Check refresh and supported import against the final writes, including mode changes, cleared properties and failure paths.
   - Under `IMPL-SCHEMA-001`, trace [field ownership][impl-read-ownership] through Read and the next plan. Contrast an external edit to a managed key with an internal key returned by the service. Check empty prior state and service-selected values.
   - Under `IMPL-WF-001C`, follow [flattened collections][impl-flatten] through each affected caller, including List and compatible lookups. Check absent and present blocks, then distinct elements and their children through final encoding. Compare with Create and Update where they map the same values.

- New or changed Resource Identity:
   - Trace [identity wiring][impl-identity] through the schema, importer and identity type under `IMPL-WF-002D`. Distinguish unsupported runtime shapes from test inference failures. Check [generated comparisons and both imports][tests-identity] under `TEST-PATTERN-019`.
   - Verify callback and completion writes under `IMPL-WF-002C` with both settings. Trace [identity reconstruction][impl-read-identity] from the saved or imported ID without relying on prior identity. Check every key and setter error in Read and in each applicable List result.

- New and changed List queries:
   - Apply `IMPL-WF-002A` for retrofits. For each List, compare the [query scope][impl-list-scope] with the supported operations under `IMPL-WF-002E`. Trace the selected parent or subscription and filters through the request, then one result through ID, identity and state encoding.

- Schema design:
   - Apply `IMPL-SCHEMA-009` to [collection bounds][schema-cardinality] at each configurable level. Check omission, explicit empty inputs and each verified boundary separately.
   - Apply `IMPL-SCHEMA-009A` to [new list or set choices][schema-collections]. Start with a list. Before using a set, establish what a list cannot represent and verify distinct membership through the actual set function. Preserve existing types during maintenance.
   - Apply `IMPL-SCHEMA-001` before choosing `Optional` + `Computed`. Compare omission on Create with [removal from an existing resource][schema-optional-computed]. For a promised reset, verify the plan with prior state before implementing the write.
   - For [encryption and TLS][security-encryption], apply `IMPL-SCHEMA-001` to each setting. Compare the plan for an existing resource with the Create defaults before changing the schema.
   - For [location and data placement][security-residency], trace each configurable setting and computed result separately under `IMPL-SCHEMA-001`. Check changes that leave the deployment location unchanged.
   - For [compliance controls][security-compliance-checks], identify the configurable inputs, conditional prerequisites, and scope of any returned assessment under `IMPL-SCHEMA-001`.
   - Apply `IMPL-SCHEMA-002` to [schema declarations][schema-order]. Trace the target's ID inputs before placing new fields.
   - Before exposing an Azure field in a new role, check [field eligibility][schema-preview] under `IMPL-SCHEMA-007` even when the SDK is unchanged.
   - For [portal-required inputs][schema-portal], apply `IMPL-SCHEMA-012` to the applicable configuration. Verify what the request omits and what the resource can do without it before choosing `Optional`.
   - Compare public paths under `IMPL-SCHEMA-014` before writing keys or model tags. Check [word boundaries and ID references][schema-names] on new paths and preserve shipped spellings. Carry each key through mappings, tests and docs.
   - For [quantities and durations][schema-consistency], verify the units, accepted values, and any conversion on write and refresh under `IMPL-SCHEMA-003`. Preserve shipped inputs.
   - Apply `IMPL-SCHEMA-011` to [new singleton wrappers][azure-flatten-example] before grouping related settings under `IMPL-SCHEMA-015`. Verify independent inputs and document service-confirmed expansion at the schema site.
   - For [SKU configuration][schema-sku], trace each user choice to the request and apply `IMPL-SCHEMA-015` against the prior schema.
   - Apply `IMPL-SCHEMA-016` to [fixed settings and repeatable objects][schema-fixed-settings] and [collection names][schema-collection-names]. Trace each setting through the request and refreshed state.
   - Use consistent validation and error message formats.
   - For [path inputs][security-paths] and [network inputs][security-network], identify the consumer and supported forms under `IMPL-SCHEMA-001` first. Apply `IMPL-SCHEMA-005` to find a matching validator or inline composition before choosing a short local check or a complex service-local validator.
   - For [optional blocks][schema-capabilities], apply `IMPL-SCHEMA-010` at each level. Check resulting combinations under `IMPL-SCHEMA-001` even when only a parent or tier changes.
   - Under `IMPL-SCHEMA-019`, trace [renamed arguments][schema-feature-flags] through schema, writes and refreshed state or [whole-surface removals][migration-removal] through warning and registration. Select coverage in both modes under `TEST-PATTERN-014`, including registration-only changes.
   - For [sensitive fields][schema-sensitive], apply `IMPL-SCHEMA-017` to inputs and returned values separately. Check what is displayed, what persists, and whether a write-only alternative is applicable.
   - For [write-only inputs][schema-write-only], check omission by mode and source pairing in each applicable element under `IMPL-SCHEMA-017`. Trace the selected source and version through Create, rotation, each supported switch and Read. Compare a fixed-version sibling edit with removal of the containing block. Verify why any request needs the value without a rotation and what the API does with it. Plan the applicable acceptance coverage under `TEST-PATTERN-017`.
   - Compare [SDK values and configurable choices][schema-enums] under `IMPL-SCHEMA-004`, even without a default. Apply `IMPL-SCHEMA-008` to [default mappings][schema-none]. Trace omission, explicit choices and removal through requests and refreshed state. Preserve existing inputs during maintenance and migration.
   - Before choosing validation, `ForceNew` or Update, apply `IMPL-SCHEMA-020` to each affected managed argument. Compare Create with [both transition directions][impl-replacement] and select a callback that can inspect the required inputs.
   - Check [Update support][impl-update-support] across the resource when adding the first or removing the last in-place transition. For new typed implementations, match the interface assertion under `IMPL-WF-001A` to the concrete value or pointer returned by `Resources()`.
   - For `CustomizeDiff`, diff suppression and their helpers, follow `IMPL-SCHEMA-013` from each caller to the [raw value][azure-unknown-values] it reads. Verify the receiver, permitted access path, lookup diagnostics and guards, including after moving a check.
   - Trace each ARM ID to its source under `IMPL-SCHEMA-006`. Check [the input and response parsers][impl-ids] separately, including nested properties and scopes. Verify mixed static casing and malformed responses through the final state, identity or request.

- Resource dependencies:
   - Apply `IMPL-WF-009` before [ordering operations][perf-dependencies]. Trace references and `depends_on` for creation and destruction, then identify the owner and prerequisites of each API write.
   - For [shared parent properties][impl-associations], inspect both registered resources even when changing only one. Separate configurable inputs from computed-only outputs and properties carried through from Azure. Match each operation to the property or member it manages. Compare the serialized payloads for an unrelated parent edit and a standalone change or removal. Check the surviving parent and siblings before teardown when demonstrating preservation.
   - Before parallelizing or batching provider calls, apply `IMPL-WF-011`. Check independence, failure policy and what each limit bounds. Trace cancellation through queued work, the last batch and worker completion.

- Lookup reuse:
   - Before adding or changing a [cache][perf-caching], trace its callers under `IMPL-WF-008`. Identify which can share a snapshot and which need a fresh observation, including calls made by the SDK wrapper.

- Pagination and streaming:
   - Apply `IMPL-WF-010` to [paged and streamed results][perf-memory]. Trace the final item, later errors, and any deferred requests through the client and iterator. Check what remains in memory before recommending an optimization.

- Update requests:
   - For typed managed Update, resolve the [effective timeout][impl-update-timeout] under `IMPL-WF-007A`, including delegated implementations. Trace the supplied context from prerequisites through each write and wait to the wrapper's Read. Check cancellation and both shorter and longer overrides.
   - Apply `IMPL-WF-002G` to [typed Update lookups][impl-update-absence]. Contrast a missing target or indispensable parent with an absent optional component or an alternate location. Verify the returned error, managed ID and remaining planned work for each reachable result.
   - Inspect the generated client for [each Update write][impl-update-completion] under `IMPL-WF-007`. Identify where the request completes and where any additional readiness check must succeed. Verify that each failure stops dependent work and reaches the wrapper.
   - Trace the [typed Update handoff][impl-update-handoff] under `IMPL-WF-002F`. Check the wrapper's Read count and returned error on both paths. Follow any generated output unavailable from GET through the state write and final Read mapping using distinct old and new values.
   - For new ordinary typed managed resources and explicit Typed SDK conversions, trace [Update inputs][impl-update-inputs] under `IMPL-WF-001C` through the active decoder to each changed value. Reuse a shared or partial model where appropriate. Verify that errors stop Update and distinguish transition checks and field-specific reads from ordinary assignments.
   - Compare Create and Update with the [typed PUT example][impl-typed-crud]. Under `IMPL-PATCH-002`, separate lifecycle decisions before reusing mappings or client operations. Check the method for each request, including any follow-up update after Create.
   - For [grouped changes][impl-update-changes], trace which planned change permits each assignment. Compare a single change with an ignored sibling whose remote value is newer.
   - For [changes in the same plan][impl-update-sequence], trace what each branch completes and what remains. Check switches, prerequisite failures and the values sent by later writes against `IMPL-PATCH-002` and `IMPL-WF-009`.
   - Trace [zero and empty inputs][impl-update-values] through validation, the effective change, mapping and serialization. Compare removal alone with an unrelated edit while the field remains omitted.
   - Before [building the request][impl-update-payload], distinguish required remote values from required request structures. Check incomplete GET handling and compare the serialized payload for a new optional block and an unrelated edit.
   - For a [PATCH exception][azure-patch], document why PUT cannot work above the request. Check the serialized removal and unchanged cases under `IMPL-PATCH-001` and `IMPL-PATCH-002`.

- Typed managed Delete:
   - Resolve the [registered typed Delete default][impl-delete-timeout] under `IMPL-WF-007A` independently of any saved timeout, including for delegated and state-only callbacks. Follow the supplied context and cancellation from the first prerequisite through the final wait or cleanup.
   - Select the [Delete path][impl-delete] under `IMPL-WF-009` from the persisted target and supported lifecycle. Trace who owns each link, setting and cleanup target. Apply [Delete protections][impl-delete-protections] before the work they govern. Compare the default and configured paths through the actual request options, including which objects must survive.
   - Trace [Delete inputs][impl-delete-inputs] under `IMPL-WF-001C` from the instance being removed. Separate ID components, additional saved fields and current Azure facts. Verify the saved values after refresh and supported import, including what an empty result means and where decoding or validation failures stop deletion.
   - Inspect the generated client for [each Delete write][impl-delete-completion] under `IMPL-WF-007`, including detach, reset, purge and cleanup. Distinguish SDK completion from any required consistency check. Verify that either failure stops dependent work.
   - Apply `IMPL-WF-002G` to each return. Contrast confirmed absence with a failed lookup or incomplete result. Follow the caller after an already missing target, a failed wait or a partial detach. Verify the result reaches Terraform without relying on a follow-up Read.

- New or changed typed data source Read paths:
   - Under `IMPL-WF-007C`, check the [typed data source Read default][impl-data-source-timeout] returned through any factory. Separately trace the supplied `ctx` through requests, retries and later pages, including cancellation during a wait.
   - Trace the data source's own [arguments and outputs][impl-data-source-inputs] under `IMPL-WF-001C`. For a new or converted lookup, check `ModelObject()` and decode ordinary inputs before their first use. Follow tags and helpers to the request or filter and each applicable result to its final writer. Do not copy unrelated managed or API fields.
   - Establish the [lookup target][impl-data-source-scope] under `IMPL-SCHEMA-006A`. Distinguish individual segments, a full target or parent ID and independent links. Check the actual request, selection and state with distinct supported scopes. Verify any restriction before rejecting a mismatch.
   - Apply `IMPL-WF-002G` to the [lookup result][impl-data-source-lookup]. Establish the minimum result count and [selection behavior][impl-data-source-selection]: a unique key, exactly one filtered match, an established ranking or a collection. Check whether a later page can change the result. Follow required and optional requests, alternatives and page errors through helpers to the final error or encoded result. Check shared helpers separately for managed Read.
   - Choose the [Terraform ID][impl-data-source-id] under `IMPL-SCHEMA-006C` from the promised result. Trace the last effective write on each success path, including empty results. Compare equivalent reads and any prior public format.

- Error handling:
   - Trace each failure through its callers. Apply `IMPL-ERR-001` to request, wait and internal diagnostics, including [sensitive content][security-sensitive-data]. Check any caller that still needs the underlying error.
   - Verify the [actual parser and message][errors-parsing] under `IMPL-ERR-002` before adding context.

- Logging: Check what the caller and helpers already emit under `IMPL-CODE-002`. Compare the [typed and untyped removal paths][errors-typed].

- Polling:
   - Apply `IMPL-WF-007` to the actual client and operation context. For legacy retry or state-change migrations, use `custom-poller-migration` under `IMPL-WF-001A`.

- Tests:
   - Check the [registered upgrade chain][migration-state] under `IMPL-SCHEMA-018` and identify the release and setup for each old state under `TEST-PATTERN-013`. Distinguish [rolling comparisons][tests-rolling] under `TEST-PATTERN-018` from migration coverage.
   - For an existing or requested sequence or a verified shared Azure limit, locate the [suite owner][tests-sequential] under `TEST-WF-008` before placing tests or generating identity coverage.
   - Trace changed behavior and existing coverage under `IMPL-TEST-001`. Apply `TEST-WF-006` and `TEST-PATTERN-005` before proposing [unit coverage][tests-unit]. Include the rationale in the test file. For provider-defined functions use `TEST-WF-005`.
   - For a new data source or materially changed lookup, follow `IMPL-TEST-002` and `TEST-PATTERN-015` from the affected selector, output, ID or diagnostic to the [lookup assertions][tests-lookup]. Identify which check would catch the wrong result. Route gaps to `acceptance-testing` and verify the resulting coverage.
   - For a changed replacement decision, identify the triggering transition and select [plan action coverage][tests-replacement] under `TEST-PATTERN-002`.
   - Route new or materially changed `Optional` + `Computed` resets to `acceptance-testing` for [focused coverage][tests-update] under `TEST-PATTERN-002`, including during maintenance.
   - For new resources that add a list resource, plan dedicated list query tests alongside the resource lifecycle tests in the selected layout.
   - Under `IMPL-TEST-003`, identify whether the change adds a provider setting, changes its effect or reuses it unchanged. Apply `TEST-PATTERN-011` to the affected behavior and existing coverage.
   - For acceptance-test-specific guidance, use the testing compliance contract and the `acceptance-testing` skill instead of treating this skill as the source of detailed acctest patterns.

<a name="implementation-targets"></a>

## Surface-specific targets

Keep the implementation targets aligned to the surface type. Do not assume all framework-style work uses the same client, registration, test, or documentation targets.

- Ordinary resource or data source:
   - implementation target: the resource or data source in its owning package
   - registration target: for a new type, check [existing service membership][impl-existing-service] before wiring `Resources()` or `DataSources()` in `registration.go`; preserve an existing untyped `SupportedResources()` or `SupportedDataSources()` registration during maintenance
   - client target: reuse the operation's accessor or endpoint factory. For missing wiring, distinguish an addition inside the owning service client from a new aggregate registration under `IMPL-WF-006A`.
   - docs target: `website/docs/r/` or `website/docs/d/`
   - test target: the resource or data source acceptance tests in that package's directory, except for cases hosted by a shared sequential suite

- List resource:
   - implementation target: the list companion in the parent's layout (see the paired examples)
   - registration target: trace [Framework membership and `ListResources()`][impl-framework-services], then [bind the List to its managed resource][impl-list-binding] through `Metadata` and `ResourceFunc()`
   - client target: resolve the enumeration client from the configured wrapper metadata. Reuse the parent's client when it supplies that operation.
   - docs target: `website/docs/list-resources/`
   - test target: the list query tests in that directory unless they participate in the shared sequential suite

- Ephemeral resource:
   - implementation target: the `sdk.EphemeralResource` receiver in the owning package under `IMPL-WF-004`
   - registration target: trace `SupportedFrameworkServices()` through the [`EphemeralResources()` factory][impl-ephemeral] and check the `Metadata` type name against all effective ephemeral registrations
   - client target: follow `Configure` to the receiver that runs `Open` and verify any required operation client under `IMPL-WF-006A`
   - docs target: `website/docs/ephemeral-resources/`
   - test target: the ephemeral tests alongside that implementation

- Action:
   - implementation target: apply `IMPL-WF-004A` to the [Action package and receiver][impl-actions], distinguishing a new type from maintenance
   - registration target: trace `SupportedFrameworkServices()` through `Actions()` to the factory and check the `Metadata` type name against the intended Action and other registered Actions
   - client target: follow [Framework configuration][impl-framework-clients] through `Configure` to the receiver used by `Invoke`
   - docs target: `website/docs/actions/`
   - test target: invocation tests in the Action directory, gated for the Terraform features used

- Provider-defined function:
   - implementation target: apply `IMPL-WF-005` in `internal/provider/function/`. Distinguish a new function from maintenance and check both function-level descriptions against its inputs and result before handing off the page.
   - registration target: follow the [provider's `Functions()` factory][impl-functions] to the unqualified `Metadata` name and check uniqueness
   - evaluation target: compare `Definition` with argument order, result shape and `function.FuncError` handling in `Run`. Trace helpers for purity instead of wiring a service client.
   - docs target: when documentation edits are in scope, read `.github/skills/function-docs-writer/SKILL.md` to EOF and verify `FUNCTION-DOCS-WRITER-SKILL-EOF`. Complete its preflight before editing. Hand off the registered name and behavior for the manual page and any existing Terraform examples. For a plan only, describe the handoff without invoking the writer.
   - test target: match the signature and call in the `TEST-WF-005` unit tests.

## Implementation checklist

Use this as the procedural implementation workflow. For provider-defined functions, follow the [function targets][implementation-targets] instead of the service, Azure client and resource lifecycle steps.

- Analyze request:
   - identify the Azure service and resource type
   - check which surfaces already exist and whether the request explicitly calls for an SDK or layout migration
   - check the required API before starting feature work. If onboarding or an upgrade is outstanding, plan the separate prerequisite PR under `IMPL-WF-001D` or `IMPL-WF-006`. Work only on the authorized prerequisite and stop before implementing the feature.
   - select the implementation model and, for managed resources and data sources, the package layout before choosing a template

- Set up structure:
   - locate the service directory and nearby implementation pattern
   - identify required files such as resource, tests, utilities, docs, and registration changes. For new or migrated typed managed resources, map [resource declarations][impl-resource-package] under `IMPL-WF-001E` and verify the model types and their order against `ModelObject()`
   - for an SDK or layout migration, compare [registrations before and after][migration-registration] under `IMPL-WF-001D`. Trace each affected type and any existing List to the destination. Account for both untyped maps in every supported mode before retaining or removing the provider entry.
   - check the matching collection in `internal/provider/services.go` even for an existing service adding its first Framework operation. Follow `SupportedFrameworkServices()` through the matching hook to the receiver. Keep any required typed and untyped registrations.
   - follow the [new service and TeamCity example][impl-new-service]. For API onboarding, verify initialization through `Build`, including `buildAutoClients` where applicable, separately from the generated helper and getter. For onboarding or registration alone, complete the generation checks below and any required test overrides, then stop before feature work.

- Implement core logic:
   - define model or schema with the required Azure properties
   - implement the operations supported by the selected surface; do not add Update to an immutable resource
   - trace [expand and flatten mappings][impl-mapping] through the SDK under `IMPL-WF-001C`. For [mixed state writes][impl-state-writes], compare each setter with the active model tags and verify the final value
   - follow the [helper ownership examples][impl-helpers]; verify that equivalent callers share one implementation and that distinct omission, removal, and state behavior survives
   - for updates, verify the method, concurrent changes and removal behavior under `IMPL-PATCH-002` and `IMPL-PATCH-001`
   - check nil handling and ID handling against the target model and nearby patterns

- Add validation and error handling:
   - implement ID validation or parsing where applicable
   - verify which checks run, defer or report errors for unknown, omitted, empty and explicit zero inputs under `IMPL-SCHEMA-013`. Include a known parent with an unresolved child. For migrations, [compare the outcomes before and after][migration-plan], including independent checks
   - use provider-standard error formatting
   - add appropriate timeout behavior

- Create tests:
   - for managed resources, apply `TEST-WF-002` to each scenario and existing coverage before generating tests. For other surfaces follow the registered operation
   - match claimed [Update coverage][tests-in-place] to the effective change on the managed resource under `TEST-PATTERN-002`, not just the presence of a second apply
   - use Create's conflict check and diagnostic to build the [requiresImport scenario][tests-requires-import] under `TEST-PATTERN-004`

- Verify [generation inputs and outputs][impl-generation] under `IMPL-WF-001D`:
   - identify the owning directives and compare the expected outputs with existing work before running authorized generation
   - account for new, changed and removed files, including untracked files and source rewrites. Report any failed or unperformed generation and configuration checks with the affected paths

- Write documentation:
   - add or update the matching page under [surface-specific targets][implementation-targets]
   - add the list-resource docs page when list support is required
   - keep import documentation aligned to implementation evidence when the doc type supports import instructions

## Output expectation

When asked to implement something, provide:

- A short plan (files to touch)
- The schema + CRUD mapping decisions for managed resources, or the corresponding inputs, operation and outputs for other surfaces
- The minimal set of code changes needed
- How you validated, including affected generated files, outstanding checks, builds and tests

<!-- Internal Section Anchors -->

[implementation-targets]: #implementation-targets

<!-- Cross-Document Section Anchors -->

[api-versions]: ../../instructions/api-evolution-patterns.instructions.md#api-versions
[azure-flatten-example]: ../../instructions/azure-patterns.instructions.md#azure-flatten-example
[azure-patch]: ../../instructions/azure-patterns.instructions.md#azure-patch
[azure-raw-config]: ../../instructions/azure-patterns.instructions.md#azure-raw-config
[azure-unknown-values]: ../../instructions/azure-patterns.instructions.md#azure-unknown-values
[docs-verification]: ../../instructions/ai-skill-routing-docs.instructions.md#docs-verification
[errors-operation]: ../../instructions/error-patterns.instructions.md#errors-operation
[errors-parsing]: ../../instructions/error-patterns.instructions.md#errors-parsing
[errors-typed]: ../../instructions/error-patterns.instructions.md#errors-typed
[impl-actions]: ../../instructions/implementation-guide.instructions.md#impl-actions
[impl-associations]: ../../instructions/implementation-guide.instructions.md#impl-associations
[impl-callback-identity]: ../../instructions/implementation-guide.instructions.md#impl-callback-identity
[impl-clients]: ../../instructions/implementation-guide.instructions.md#impl-clients
[impl-collections]: ../../instructions/implementation-guide.instructions.md#impl-collections
[impl-create-handoff]: ../../instructions/implementation-guide.instructions.md#impl-create-handoff
[impl-create-inputs]: ../../instructions/implementation-guide.instructions.md#impl-create-inputs
[impl-create-presence]: ../../instructions/implementation-guide.instructions.md#impl-create-presence
[impl-create-readiness]: ../../instructions/implementation-guide.instructions.md#impl-create-readiness
[impl-create-scope]: ../../instructions/implementation-guide.instructions.md#impl-create-scope
[impl-create-timeout]: ../../instructions/implementation-guide.instructions.md#impl-create-timeout
[impl-data-source-id]: ../../instructions/implementation-guide.instructions.md#impl-data-source-id
[impl-data-source-inputs]: ../../instructions/implementation-guide.instructions.md#impl-data-source-inputs
[impl-data-source-lookup]: ../../instructions/implementation-guide.instructions.md#impl-data-source-lookup
[impl-data-source-scope]: ../../instructions/implementation-guide.instructions.md#impl-data-source-scope
[impl-data-source-selection]: ../../instructions/implementation-guide.instructions.md#impl-data-source-selection
[impl-data-source-timeout]: ../../instructions/implementation-guide.instructions.md#impl-data-source-timeout
[impl-data-sources]: ../../instructions/implementation-guide.instructions.md#impl-data-sources
[impl-delete]: ../../instructions/implementation-guide.instructions.md#impl-delete
[impl-delete-completion]: ../../instructions/implementation-guide.instructions.md#impl-delete-completion
[impl-delete-inputs]: ../../instructions/implementation-guide.instructions.md#impl-delete-inputs
[impl-delete-protections]: ../../instructions/implementation-guide.instructions.md#impl-delete-protections
[impl-delete-timeout]: ../../instructions/implementation-guide.instructions.md#impl-delete-timeout
[impl-ephemeral]: ../../instructions/implementation-guide.instructions.md#impl-ephemeral
[impl-existing-service]: ../../instructions/implementation-guide.instructions.md#impl-existing-service
[impl-flatten]: ../../instructions/implementation-guide.instructions.md#impl-flatten
[impl-framework-clients]: ../../instructions/implementation-guide.instructions.md#impl-framework-clients
[impl-framework-services]: ../../instructions/implementation-guide.instructions.md#impl-framework-services
[impl-functions]: ../../instructions/implementation-guide.instructions.md#impl-functions
[impl-generation]: ../../instructions/implementation-guide.instructions.md#impl-generation
[impl-helpers]: ../../instructions/implementation-guide.instructions.md#impl-helpers
[impl-identity]: ../../instructions/implementation-guide.instructions.md#impl-identity
[impl-ids]: ../../instructions/implementation-guide.instructions.md#impl-ids
[impl-import-checks]: ../../instructions/implementation-guide.instructions.md#impl-import-checks
[impl-list-binding]: ../../instructions/implementation-guide.instructions.md#impl-list-binding
[impl-list-scope]: ../../instructions/implementation-guide.instructions.md#impl-list-scope
[impl-list-support]: ../../instructions/implementation-guide.instructions.md#impl-list-support
[impl-mapping]: ../../instructions/implementation-guide.instructions.md#impl-mapping
[impl-model]: ../../instructions/implementation-guide.instructions.md#impl-model
[impl-new-service]: ../../instructions/implementation-guide.instructions.md#impl-new-service
[impl-read-absence]: ../../instructions/implementation-guide.instructions.md#impl-read-absence
[impl-read-identity]: ../../instructions/implementation-guide.instructions.md#impl-read-identity
[impl-read-ownership]: ../../instructions/implementation-guide.instructions.md#impl-read-ownership
[impl-read-scope]: ../../instructions/implementation-guide.instructions.md#impl-read-scope
[impl-read-state]: ../../instructions/implementation-guide.instructions.md#impl-read-state
[impl-read-timeout]: ../../instructions/implementation-guide.instructions.md#impl-read-timeout
[impl-registration]: ../../instructions/implementation-guide.instructions.md#impl-registration
[impl-replacement]: ../../instructions/implementation-guide.instructions.md#impl-replacement
[impl-resource-package]: ../../instructions/implementation-guide.instructions.md#impl-resource-package
[impl-state-writes]: ../../instructions/implementation-guide.instructions.md#impl-state-writes
[impl-typed-crud]: ../../instructions/implementation-guide.instructions.md#impl-typed-crud
[impl-untyped-create-timeout]: ../../instructions/implementation-guide.instructions.md#impl-untyped-create-timeout
[impl-update-absence]: ../../instructions/implementation-guide.instructions.md#impl-update-absence
[impl-update-changes]: ../../instructions/implementation-guide.instructions.md#impl-update-changes
[impl-update-completion]: ../../instructions/implementation-guide.instructions.md#impl-update-completion
[impl-update-handoff]: ../../instructions/implementation-guide.instructions.md#impl-update-handoff
[impl-update-inputs]: ../../instructions/implementation-guide.instructions.md#impl-update-inputs
[impl-update-payload]: ../../instructions/implementation-guide.instructions.md#impl-update-payload
[impl-update-sequence]: ../../instructions/implementation-guide.instructions.md#impl-update-sequence
[impl-update-support]: ../../instructions/implementation-guide.instructions.md#impl-update-support
[impl-update-timeout]: ../../instructions/implementation-guide.instructions.md#impl-update-timeout
[impl-update-values]: ../../instructions/implementation-guide.instructions.md#impl-update-values
[impl-variants]: ../../instructions/implementation-guide.instructions.md#impl-variants
[migration-matrix]: ../../instructions/migration-guide.instructions.md#migration-matrix
[migration-plan]: ../../instructions/migration-guide.instructions.md#migration-plan
[migration-registration]: ../../instructions/migration-guide.instructions.md#migration-registration
[migration-removal]: ../../instructions/migration-guide.instructions.md#migration-removal
[migration-state]: ../../instructions/migration-guide.instructions.md#migration-state
[migration-target]: ../../instructions/migration-guide.instructions.md#migration-target
[perf-caching]: ../../instructions/performance-optimization.instructions.md#perf-caching
[perf-dependencies]: ../../instructions/performance-optimization.instructions.md#perf-dependencies
[perf-memory]: ../../instructions/performance-optimization.instructions.md#perf-memory
[perf-parallelism]: ../../instructions/performance-optimization.instructions.md#perf-parallelism
[schema-boundary]: ../../instructions/schema-patterns.instructions.md#schema-boundary
[schema-capabilities]: ../../instructions/schema-patterns.instructions.md#schema-capabilities
[schema-cardinality]: ../../instructions/schema-patterns.instructions.md#schema-cardinality
[schema-collection-names]: ../../instructions/schema-patterns.instructions.md#schema-collection-names
[schema-collections]: ../../instructions/schema-patterns.instructions.md#schema-collections
[schema-consistency]: ../../instructions/schema-patterns.instructions.md#schema-consistency
[schema-enums]: ../../instructions/schema-patterns.instructions.md#schema-enums
[schema-feature-flags]: ../../instructions/schema-patterns.instructions.md#schema-feature-flags
[schema-fixed-settings]: ../../instructions/schema-patterns.instructions.md#schema-fixed-settings
[schema-names]: ../../instructions/schema-patterns.instructions.md#schema-names
[schema-none]: ../../instructions/schema-patterns.instructions.md#schema-none
[schema-optional-computed]: ../../instructions/schema-patterns.instructions.md#schema-optional-computed
[schema-order]: ../../instructions/schema-patterns.instructions.md#schema-order
[schema-portal]: ../../instructions/schema-patterns.instructions.md#schema-portal
[schema-preview]: ../../instructions/schema-patterns.instructions.md#schema-preview
[schema-sensitive]: ../../instructions/schema-patterns.instructions.md#schema-sensitive
[schema-sku]: ../../instructions/schema-patterns.instructions.md#schema-sku
[schema-write-only]: ../../instructions/schema-patterns.instructions.md#schema-write-only
[security-compliance-checks]: ../../instructions/security-compliance.instructions.md#security-compliance-checks
[security-encryption]: ../../instructions/security-compliance.instructions.md#security-encryption
[security-network]: ../../instructions/security-compliance.instructions.md#security-network
[security-paths]: ../../instructions/security-compliance.instructions.md#security-paths
[security-residency]: ../../instructions/security-compliance.instructions.md#security-residency
[security-sensitive-data]: ../../instructions/security-compliance.instructions.md#security-sensitive-data
[tests-identity]: ../../instructions/testing-guidelines.instructions.md#tests-identity
[tests-in-place]: ../../instructions/testing-guidelines.instructions.md#tests-in-place
[tests-lookup]: ../../instructions/testing-guidelines.instructions.md#tests-lookup
[tests-replacement]: ../../instructions/testing-guidelines.instructions.md#tests-replacement
[tests-requires-import]: ../../instructions/testing-guidelines.instructions.md#tests-requires-import
[tests-rolling]: ../../instructions/testing-guidelines.instructions.md#tests-rolling
[tests-sequential]: ../../instructions/testing-guidelines.instructions.md#tests-sequential
[tests-unit]: ../../instructions/testing-guidelines.instructions.md#tests-unit
[tests-update]: ../../instructions/testing-guidelines.instructions.md#tests-update
[troubleshoot-provider]: ../../instructions/troubleshooting-decision-trees.instructions.md#troubleshoot-provider

<!-- RESOURCE-IMPLEMENTATION-SKILL-EOF -->
