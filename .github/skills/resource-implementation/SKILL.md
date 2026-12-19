---
name: resource-implementation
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
- [Migration guide](../../instructions/migration-guide.instructions.md#migration-decision-matrix) for layout-only moves, explicit SDK conversions, state upgrades, and breaking changes
- [API evolution guide](../../instructions/api-evolution-patterns.instructions.md#azure-api-version-management) for service API upgrades and preview exceptions (`IMPL-WF-006`)
- `.github/instructions/azure-patterns.instructions.md`
- `.github/instructions/schema-patterns.instructions.md`
- [Error patterns](../../instructions/error-patterns.instructions.md#operation-and-internal-errors) for changed diagnostics
- [Troubleshooting](../../instructions/troubleshooting-decision-trees.instructions.md#which-provider-ran) for runtime diagnosis
- [Performance](../../instructions/performance-optimization.instructions.md#parallel-processing-patterns) for concurrency and batching
- `.github/instructions/provider-guidelines.instructions.md`
- `.github/instructions/code-clarity-enforcement.instructions.md`

For legacy polling migrations under `internal/**/*.go`, also use:

- `.github/skills/custom-poller-migration/SKILL.md`

For acceptance-test-specific work under `internal/**/*_test.go`, use the testing compliance contract and the `acceptance-testing` skill instead of treating this skill as the test authority.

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
- If multiple skills are invoked, each skill should append its own `Skill used: ...` line.
- Do NOT emit the marker in intermediate/progress updates; only in the final response.

## Template tokens (placeholders)

When you need a placeholder in examples or guidance, always use the explicit token format `{{TOKEN_NAME}}`.

Rules:
- Use ALL-CAPS token names with underscores (for example `{{RESOURCE_NAME}}`, `{{API_VERSION}}`).
- Do not use ambiguous placeholders like `<name>` or `...`.
- Do not leave tokens in final repository output; tokens are for skill guidance/examples only.
- If any `{{...}}` token would appear in final output, replace it before responding.

## Default approach

- For each new ordinary resource or data source, apply `IMPL-WF-001` before choosing the [managed resource](../../instructions/implementation-guide.instructions.md#new-or-migrated-typed-resource-use-the-resource-package) or [data source](../../instructions/implementation-guide.instructions.md#typed-data-source-placement) package under `IMPL-WF-001B`. For maintenance or migration, identify what to preserve under `IMPL-WF-001A`.
- For each [implementation model](../../instructions/implementation-guide.instructions.md#implementation-model-identification), follow the concrete registration or intended interface to the relevant operation. Compare the [provider registration](../../instructions/implementation-guide.instructions.md#provider-registration) before and after the change, including generated entries and any mode gates.

## Workflow (recommended)

- For a reported failure, establish the active build and failing phase under `IMPL-EVID-003` before changing behavior. Distinguish CLI selection from an acceptance runner's provider setup.

- Find similar existing implementations:
   - Select a sibling only after resolving the target's SDK model and package layout.
   - Apply `IMPL-EVID-002` to each behavior being reused. Trace the target operation before adopting a sibling's assumptions. Explain any necessary exception in the mapping decisions and identify unresolved constraints before changing behavior.
   - Check [variant constraints](../../instructions/implementation-guide.instructions.md#cross-implementation-consistency-validation) under `IMPL-SCHEMA-001` before reusing a sibling's schema, validation or tests.

- Confirm API model structure before mapping fields:
   - Trace the [configured client](../../instructions/implementation-guide.instructions.md#client-management-pattern) from provider setup to the target method. Check the Azure plane, SDK eligibility and API version independently. Follow new helper dependencies to their imports.
   - Do not guess types or required properties.
   - When needed, inspect the Azure SDK model structs or the provider’s generated clients.

- New managed-resource workflow expectations:
   - Plan identity, listing and documentation under `IMPL-WF-002` and `IMPL-WF-003`.
   - If no list API exists, do not silently omit the list resource; call out the exception path and the need for maintainer-reviewed `allow-without-list` or `list-not-supported` labeling.

- New or changed Resource Identity:
   - Trace [identity wiring](../../instructions/implementation-guide.instructions.md#resource-identity-wiring) through the schema, importer and identity type under `IMPL-WF-002D`. Distinguish unsupported runtime shapes from test inference failures. Check [generated comparisons and both imports](../../instructions/testing-guidelines.instructions.md#generated-resource-identity-tests) under `TEST-PATTERN-019`.
   - Verify [callback and completion paths](../../instructions/implementation-guide.instructions.md#callback-based-create-pattern-for-resource-identity) under `IMPL-WF-002C` with early persistence enabled and disabled. Trace Read and any List flattener separately.

- New and changed List queries:
   - Apply `IMPL-WF-002A` for retrofits. For each List, compare the [query scope](../../instructions/implementation-guide.instructions.md#list-query-scope) with the supported operations under `IMPL-WF-002E`. Trace the selected parent or subscription and filters through the request, then one result through ID, identity and state encoding.

- Schema design:
   - Apply `IMPL-SCHEMA-001` before choosing `Optional` + `Computed`. Establish why it is needed and compare omission on Create with [removal from an existing resource](../../instructions/schema-patterns.instructions.md#optionalcomputed-field-testing), including whether Update runs.
   - For [encryption and TLS](../../instructions/security-compliance.instructions.md#encryption-and-data-protection), apply `IMPL-SCHEMA-001` to each setting. Compare the plan for an existing resource with the Create defaults before changing the schema.
   - For [location and data placement](../../instructions/security-compliance.instructions.md#data-residency-and-sovereignty), trace each configurable setting and computed result separately under `IMPL-SCHEMA-001`. Check changes that leave the deployment location unchanged.
   - For [compliance controls](../../instructions/security-compliance.instructions.md#compliance-validation), identify the configurable inputs, conditional prerequisites, and scope of any returned assessment under `IMPL-SCHEMA-001`.
   - Use `IMPL-SCHEMA-002` for schema declaration order; identify the object's ID arguments before ordering the other fields.
   - Before writing schema keys or model tags, compare the original and proposed Terraform paths under `IMPL-SCHEMA-014`. Use [full words for new fields](../../instructions/schema-patterns.instructions.md#upstream-property-naming-rules) and preserve shipped spellings during maintenance and migration. Carry each chosen key through mappings, tests, and docs.
   - For [quantities and durations](../../instructions/schema-patterns.instructions.md#consistency-across-resources), verify the units, accepted values, and any conversion on write and refresh under `IMPL-SCHEMA-003`. Preserve shipped inputs.
   - Group semantically related arguments when the portal or CLI already presents them as one settings area and a flat schema would scatter that configuration.
   - Avoid ambiguous collection-shaped schemas where multiple entries can describe the same conceptual slot.
   - Use singular names for configured object blocks and plural names for primitive or computed multi-value collections.
   - Use consistent validation and error message formats.
   - For [path inputs](../../instructions/security-compliance.instructions.md#path-traversal-prevention) and [network inputs](../../instructions/security-compliance.instructions.md#network-security), identify the consumer and supported forms under `IMPL-SCHEMA-001` first. Apply `IMPL-SCHEMA-005` to find a matching validator or inline composition before choosing a short local check or a complex service-local validator.
   - For [optional blocks](../../instructions/schema-patterns.instructions.md#optional-blocks-and-capability-checks), apply `IMPL-SCHEMA-010` at each level. Check resulting combinations under `IMPL-SCHEMA-001` even when only a parent or tier changes.
   - For [next-major property renames](../../instructions/schema-patterns.instructions.md#sixpointoh-feature-flag-patterns), trace each supported name through schema, writes, and refreshed state in both modes under `IMPL-SCHEMA-019`. Select compatibility coverage under `TEST-PATTERN-014`.
   - For [sensitive fields](../../instructions/schema-patterns.instructions.md#sensitive-field-patterns), apply `IMPL-SCHEMA-017` to inputs and returned values separately. Check what is displayed, what persists, and whether a write-only alternative is applicable.
   - Before adding a [write-only alternative](../../instructions/schema-patterns.instructions.md#write-only-value-sources), check whether each mode permits omitting both sources. Trace the selected value and trigger through Create, each supported switch, rotation and Read. Plan the applicable acceptance coverage under `TEST-PATTERN-017`.
   - Compare [SDK values and configurable choices](../../instructions/schema-patterns.instructions.md#sdk-enum-helpers-should-be-preferred-when-they-match-reality) under `IMPL-SCHEMA-004`, even without a default. Apply `IMPL-SCHEMA-008` to [default mappings](../../instructions/schema-patterns.instructions.md#the-none-value-pattern). Trace omission, explicit choices and removal through requests and refreshed state. Preserve existing inputs during maintenance and migration.
   - Before choosing validation, `ForceNew` or Update, apply `IMPL-SCHEMA-020` to each affected managed argument. Compare Create with [both transition directions](../../instructions/implementation-guide.instructions.md#conditional-replacement) and select a callback that can inspect the required inputs.
   - For `CustomizeDiff`, diff suppression and their helpers, follow `IMPL-SCHEMA-013` from each caller to the [raw value](../../instructions/azure-patterns.instructions.md#unknown-ctyvalue-traversal-pattern) it reads. Verify the receiver, permitted access path, lookup diagnostics and guards, including after moving a check.
   - Trace each ARM ID to its source under `IMPL-SCHEMA-006`. Check [the input and response parsers](../../instructions/implementation-guide.instructions.md#resource-id-management) separately, including nested properties and scopes. Verify mixed static casing and malformed responses through the final state, identity or request.

- Resource dependencies:
   - Apply `IMPL-WF-009` before [ordering operations](../../instructions/performance-optimization.instructions.md#resource-dependency-optimization). Trace references and `depends_on` for creation and destruction, then identify the owner and prerequisites of each API write. Compare the payloads of any writers sharing an endpoint.
   - Before parallelizing or batching provider calls, apply `IMPL-WF-011`. Check independence, failure policy and what each limit bounds. Trace cancellation through queued work, the last batch and worker completion.

- Lookup reuse:
   - Before adding or changing a [cache](../../instructions/performance-optimization.instructions.md#caching-strategies), trace its callers under `IMPL-WF-008`. Identify which can share a snapshot and which need a fresh observation, including calls made by the SDK wrapper.

- Pagination and streaming:
   - Apply `IMPL-WF-010` to [paged and streamed results](../../instructions/performance-optimization.instructions.md#memory-efficient-data-processing). Trace the final item, later errors, and any deferred requests through the client and iterator. Check what remains in memory before recommending an optimization.

- Update requests:
   - Start with the [typed PUT example](../../instructions/implementation-guide.instructions.md#typed-crud-operations-pattern). Apply `IMPL-PATCH-002` before choosing an update method, including any follow-up update after Create.
   - For a [PATCH exception](../../instructions/azure-patterns.instructions.md#patch-operation-pattern), document why PUT cannot work above the request. Check the serialized removal and unchanged cases under `IMPL-PATCH-001` and `IMPL-PATCH-002`.

- Error handling:
   - Trace each failure through its callers. Apply `IMPL-ERR-001` to request, wait and internal diagnostics, including [sensitive content](../../instructions/security-compliance.instructions.md#sensitive-data-handling). Check any caller that still needs the underlying error.
   - Verify the [actual parser and message](../../instructions/error-patterns.instructions.md#parsing-error-context) under `IMPL-ERR-002` before adding context.

- Logging discipline:
   - Do not add generic lifecycle/provider logging such as `Import check`, `Creating`, `Reading`, `Updating`, or `Deleting` when it only duplicates Terraform core or provider-native logging.
   - Keep provider-side logging only when it adds unique diagnostic value beyond the existing log stream.
   - If a broad lifecycle logging pattern is desired, assume it belongs in the shared SDK/framework layer rather than as ad hoc per-resource log lines.
   - The narrow exception is established not-found/removing-from-state diagnostics when they provide distinct debugging value.

- Polling:
   - Apply `IMPL-WF-007` to the actual client and operation context. For legacy retry or state-change migrations, use `custom-poller-migration` under `IMPL-WF-001A`.

- Tests:
   - For a state upgrader, identify the release and setup for each old state under `TEST-PATTERN-013`. Distinguish [rolling comparisons](../../instructions/testing-guidelines.instructions.md#rolling-release-comparisons) under `TEST-PATTERN-018` from migration coverage.
   - For a verified shared Azure limit, locate the [suite owner](../../instructions/testing-guidelines.instructions.md#sequential-acceptance-suites) under `TEST-WF-008` before placing tests or generating identity coverage.
   - Trace changed behavior and existing coverage under `IMPL-TEST-001`. Apply `TEST-WF-006` and `TEST-PATTERN-005` before proposing [unit coverage](../../instructions/testing-guidelines.instructions.md#go-testing-patterns). Include the rationale in the test file. For provider-defined functions use `TEST-WF-005`.
   - For a changed replacement decision, identify the triggering transition and select [plan action coverage](../../instructions/testing-guidelines.instructions.md#replacement-checks) under `TEST-PATTERN-002`.
   - For new resources that add a list resource, plan dedicated list query tests alongside the resource lifecycle tests in the selected layout.
   - When changing create, update, delete, import, overwrite, or destroy logic behind a provider features block setting, do not stop at the code guard alone.
   - Apply `TEST-PATTERN-011` to the non-default branch.
   - For pre-existing remote object scenarios, prefer existing acceptance harness client callback patterns such as `CheckWithClientForResource`, `CheckWithClientWithoutResource`, or `CheckWithClient`, as appropriate, instead of inventing alternate test shapes.
   - For acceptance-test-specific guidance, use the testing compliance contract and the `acceptance-testing` skill instead of treating this skill as the source of detailed acctest patterns.

## Surface-specific targets

Keep the implementation targets aligned to the surface type. Do not assume all framework-style work uses the same client, registration, test, or documentation targets.

- Ordinary resource or data source:
   - implementation target: the resource or data source in its owning package
   - registration target: for a new type, check [existing service membership](../../instructions/implementation-guide.instructions.md#ordinary-resources-and-data-sources-in-an-existing-service) before wiring `Resources()` or `DataSources()` in `registration.go`; preserve an existing untyped `SupportedResources()` or `SupportedDataSources()` registration during maintenance
   - client target: the service-local `client/client.go` when an operation client is missing; check aggregate wiring only when the service client itself changes
   - docs target: `website/docs/r/` or `website/docs/d/`
   - test target: the resource or data source acceptance tests in that package's directory, except for cases hosted by a shared sequential suite

- List resource:
   - implementation target: the list companion in the parent's layout (see the paired examples)
   - registration target: service `registration.go` through `ListResources()`
   - client target: the configured wrapper metadata and the parent's service client
   - docs target: `website/docs/list-resources/`
   - test target: the list query tests in that directory unless they participate in the shared sequential suite

- Ephemeral resource:
   - implementation target: the factory and `Open` receiver in the owning package under `IMPL-WF-004`
   - registration target: service `registration.go` through `EphemeralResources()`
   - client target: usually reuse the owning service's client wiring rather than inventing a separate client shape just because the surface is ephemeral
   - docs target: `website/docs/ephemeral-resources/`
   - test target: the ephemeral tests alongside that implementation

- Action:
   - registration target: the service's `Actions()` entry and the factory it returns
   - implementation target: the Action receiver's schema, configuration and `Invoke` method
   - client target: follow [Framework configuration](../../instructions/implementation-guide.instructions.md#framework-client-usage) to the receiver used by `Invoke`
   - docs target: `website/docs/actions/`
   - test target: invocation tests in the Action directory

- Provider-defined function:
   - implementation target: `internal/provider/function/{{FUNCTION_NAME}}.go` under `IMPL-WF-005`
   - registration target: verify the provider's `Functions()` factory, `Metadata` name, `Definition` signature and `Run` behavior together
   - client target: do not assume `internal/clients/client.go` or a service-local `client/client.go` applies; many provider-defined functions rely on provider-level helpers or parsers instead of service client wiring
   - docs target: `website/docs/functions/`
   - test target: `internal/provider/function/*_test.go`

## Implementation checklist

Use this as the procedural implementation workflow:

- Analyze request:
   - identify the Azure service and resource type
   - check which surfaces already exist and whether the request explicitly calls for an SDK or layout migration
   - check the required API before starting feature work. If onboarding or an upgrade is outstanding, plan the separate prerequisite PR under `IMPL-WF-001D` or `IMPL-WF-006`. Work only on the authorized prerequisite and stop before implementing the feature.
   - select the implementation model and, for managed resources and data sources, the package layout before choosing a template

- Set up structure:
   - locate the service directory and nearby implementation pattern
   - identify required files such as resource, tests, utilities, docs, and registration changes
   - check the matching collection in `internal/provider/services.go` even for an existing service adding its first Framework operation. Follow `SupportedFrameworkServices()` through the matching hook to the receiver. Keep any required typed and untyped registrations.
   - follow the [new service and TeamCity example](../../instructions/implementation-guide.instructions.md#new-service-registration-and-teamcity). For registration-only work, stop after checking the service outputs and any required test overrides. For API onboarding, also trace the client through `Build` and verify both generated accessors. Report any generation or configuration checks not performed.

- Implement core logic:
   - define model or schema with the required Azure properties
   - implement the operations supported by the selected surface; do not add Update to an immutable resource
   - trace [expand and flatten mappings](../../instructions/implementation-guide.instructions.md#expandflatten-function-patterns) through the SDK under `IMPL-WF-001C`. For [mixed state writes](../../instructions/implementation-guide.instructions.md#mixed-state-writes), compare each setter with the active model tags and verify the final value
   - follow the [helper ownership examples](../../instructions/implementation-guide.instructions.md#helper-ownership-in-a-split-package); verify that equivalent callers share one implementation and that distinct omission, removal, and state behavior survives
   - for updates, verify the method, concurrent changes and removal behavior under `IMPL-PATCH-002` and `IMPL-PATCH-001`
   - check nil handling and ID handling against the target model and nearby patterns

- Add validation and error handling:
   - implement ID validation or parsing where applicable
   - add `CustomizeDiff` only when evidence-backed Azure constraints require it
   - verify which checks run, defer or report errors for unknown, omitted, empty and explicit zero inputs under `IMPL-SCHEMA-013`. Include a known parent with an unresolved child. For migrations, [compare the outcomes before and after](../../instructions/migration-guide.instructions.md#plan-checks-across-a-migration), including independent checks
   - use provider-standard error formatting
   - add appropriate timeout behavior

- Create tests:
   - add the core lifecycle or framework-specific coverage required by the chosen model
   - add `requiresImport` coverage when applicable

- Write documentation:
   - add or update the matching page under [surface-specific targets](#surface-specific-targets)
   - add the list-resource docs page when list support is required
   - keep import documentation aligned to implementation evidence when the doc type supports import instructions

## Output expectation

When asked to implement something, provide:

- A short plan (files to touch)
- The schema + CRUD mapping decisions for managed resources, or the corresponding inputs, operation and outputs for other surfaces
- The minimal set of code changes needed
- How you validated (build/tests)

<!-- RESOURCE-IMPLEMENTATION-SKILL-EOF -->
