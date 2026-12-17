---
applyTo: "internal/**/*.go"
description: "Shared implementation compliance contract (single source of truth) used by the resource-implementation skill and Go implementation routing."
---

# Implementation Compliance Contract

This file is the single source of truth for Go implementation compliance in this repository.

## Consumers

Implementation consumers MUST follow this contract:

- Consumer: `.github/skills/resource-implementation/SKILL.md`
  - Role: Implementer
  - Command: `/resource-implementation`
  - Requires EOF Load: yes
  - Goal: implement or modify Terraform AzureRM provider resources and data sources under `internal/**` while applying `IMPL-*` rules.

- Consumer: `.github/skills/custom-poller-migration/SKILL.md`
  - Role: Poller migration specialist
  - Requires EOF Load: yes

- Consumer: `.github/skills/code-review-local-changes/SKILL.md`
  - Role: Implementation auditor under `REVIEW-SCOPE-005`
  - Requires EOF Load: yes
- Consumer: `.github/skills/code-review-committed-changes/SKILL.md`
  - Role: Implementation auditor under `REVIEW-SCOPE-005`
  - Requires EOF Load: yes

- Consumer: `.github/instructions/ai-skill-routing-resource-implementation.instructions.md`
  - Role: Router
  - Requires EOF Load: no
  - Goal: route `internal/**/*.go` work through the implementation contract and the resource-implementation skill.

## Canonical sources of truth (precedence)

Use these sources with the following roles:

- Current workspace contributor guidance
  - `.github/copilot-instructions.md`
- This contract
  - Authoritative for implementation compliance, precedence, and core `IMPL-*` rules in this repository.
- Target-provider contributor guidance, when present in the workspace or explicitly fetched as evidence
  - `contributing/README.md`
  - `contributing/topics/**/*.md`

Conflict resolution:

- This contract is authoritative for implementation compliance in this repository.
- Current workspace contributor guidance is authoritative for repo-specific expectations that affect implementation behavior.
- Target-provider contributor guidance is the baseline reference when workspace evidence is insufficient, but this contract may be stricter to reduce drift and ambiguity.
- If target-provider contributor guidance adds or tightens a standard, update this contract so coverage is preserved.
- If a companion implementation guide differs from this contract, follow this contract and update the companion guide to re-align.

## Detailed companion guidance

Select only guides required by the task or workflow. Read each selected companion to EOF and verify its final marker before use. A link alone does not select another guide.

These files provide worked examples, implementation patterns, and specialized heuristics. They are companion guidance, not an independent compliance layer:

- `.github/instructions/implementation-guide.instructions.md`
- `.github/instructions/migration-guide.instructions.md`
- `.github/instructions/api-evolution-patterns.instructions.md`
- `.github/instructions/azure-patterns.instructions.md`
- `.github/instructions/schema-patterns.instructions.md`
- `.github/instructions/error-patterns.instructions.md`
- `.github/instructions/provider-guidelines.instructions.md`
- `.github/instructions/code-clarity-enforcement.instructions.md`
- `.github/instructions/troubleshooting-decision-trees.instructions.md`
- `.github/instructions/performance-optimization.instructions.md`
- `.github/instructions/security-compliance.instructions.md`

## Rule IDs

Rules are identified by stable IDs so the skill and routing layer can reference the same requirements without drifting.

ID format:
- `IMPL-<AREA>-<NNN>`

Areas:
- `EVID` = evidence and verification guardrails
- `WF` = implementation workflow expectations
- `SCHEMA` = schema design and field mapping
- `PATCH` = PATCH/residual-state handling
- `ERR` = error handling and diagnostics
- `TEST` = testing expectations
- `CODE` = code clarity, comment discipline, and Go file headers

## Evidence hierarchy

When an implementation claim affects API shape, schema mapping, validation, or severity, use this evidence order:

1. Current workspace contributor guidance and this contract
2. Existing implementation patterns under `internal/**` that apply to the target under `IMPL-EVID-002`
3. Generated or vendored SDK/client models used by the provider
4. Target-provider contributor guidance when present
5. Azure service documentation for semantics only, not for inventing provider-only requirements

If evidence is missing for a behavior-changing claim, do not guess.

---

# Contract Rules

## Evidence and verification

### IMPL-EVID-001: Do not guess API model structure
- Rule: Do not guess field types, required properties, enum values, or nested shapes when mapping provider schema to Azure SDK/client models.
- Rule: Verify those details from provider code, generated clients, SDK models, or other evidence in the hierarchy above before implementing them.

### IMPL-EVID-002: Use nearby implementations before inventing new patterns
- Rule: For authoring and review, identify the applicable rule and required behavior first. Look for a compatible same-service implementation before inventing a pattern. Examples show how to meet a requirement; neither proximity nor frequency establishes a requirement or overrides one.
- Rule: Verify the assumptions that matter to the target operation against its registration, callers, client and API version as applicable. Reuse the pattern where constraints match. A different name does not justify different behavior, and equivalent behavior need not use identical code.
- Rule: Apply an exception only within the owning rule's scope. Identify the verified constraint, why the default cannot work and the alternative that satisfies the requirement. Change only the affected behavior. If the evidence is insufficient, state what is unknown rather than copying an assumption or inventing an exception. A difference from an example alone is not a review finding.
- **Provenance**: Local safeguard.
- **Evidence**:
  - `hashicorp/terraform-provider-azurerm/contributing/topics/schema-design-considerations.md` recommends looking for validators on similar resources. The target's accepted inputs determine whether the validator fits (`IMPL-SCHEMA-004`).
  - `hashicorp/terraform-provider-azurerm/contributing/topics/best-practices.md` bases a PATCH exception on what the API supports (`IMPL-PATCH-002`), not on a sibling's choice of method.

## Workflow

### IMPL-WF-001: Prefer typed implementations for new work
- Rule: Default to the typed `internal/sdk` implementation for new ordinary resources and data sources. For a new managed resource, select its package under `IMPL-WF-001B` before using a sibling as a template. Typed describes the SDK, not the layout.
- Rule: Use untyped patterns primarily for maintenance of existing untyped implementations unless there is a strong evidence-backed reason to do otherwise.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - Upstream contributor guidance in `hashicorp/terraform-provider-azurerm/contributing/topics/best-practices.md` under `Typed vs. Untyped Resources`
  - Upstream contributor guidance there says new Data Sources and Resources should be added as typed implementations

### IMPL-WF-001A: Identify the implementation model before suggesting code
- Rule: Resolve each Terraform surface separately. Follow its actual service or provider registration through any factory to the declaring package, receiver and interface. A filename, shared Terraform name, empty registration hook or `sdk.ResourceFunc` alone does not identify a surface. For unregistered work, use the requested kind and implementation evidence and check registration separately.
- Rule: For ordinary typed implementations, `sdk.DataSource` requires Read; `sdk.Resource` requires Create, Read and Delete, with Update supplied by `sdk.ResourceWithUpdate`. Apply managed-resource import, identity and list obligations only to managed resources.
- Rule: Use the checkout's specialized interfaces for list resources (`List`), ephemeral resources (`Open`), Actions (`Actions()` factory and `Invoke`) and provider-defined functions (`Run`), not managed CRUD. A framework list wrapper does not establish the parent's SDK.
- Rule: Handle explicit migrations before defaulting to maintenance. Change only the requested SDK or layout dimension(s); otherwise preserve the existing model and layout. For new ordinary surfaces apply `IMPL-WF-001`, not the SDK of a legacy sibling.
- Rule: When the task is a migration away from `pluginsdk.Retry()`, `pluginsdk.StateChangeConf`, or `WaitForStateContext()`, consult the `custom-poller-migration` skill rather than inventing an ad hoc polling model.
- **Provenance**: Local safeguard.
- **Evidence**:
  - The [typed interfaces](https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/sdk/resource.go) and [framework registration hooks](https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/sdk/framework_service_registration.go) distinguish surfaces. The [service registration](https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/compute/registration.go) returns a factory for an [Action implementing Invoke](https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/compute/actions/virtual_machine_power/action.go).
  - Upstream contributor guidance in `hashicorp/terraform-provider-azurerm/contributing/topics/best-practices.md` under `Typed vs. Untyped Resources`
  - Upstream contributor guidance in `hashicorp/terraform-provider-azurerm/contributing/topics/guide-list-resource.md` says list resources use the framework list-resource pattern rather than the ordinary managed resource pattern
  - Upstream contributor guidance in `hashicorp/terraform-provider-azurerm/contributing/topics/guide-new-resource.md` says `pluginsdk.StateChangeConf` has been deprecated in favor of custom pollers for the relevant LRO scenarios

### IMPL-WF-001B: Select the managed resource's package layout independently of its SDK
- Rule: For implementation and review, resolve the Terraform name through the owning service's registration to the declaring Go package and resource type. Follow that receiver across files for schema, model, identity, lifecycle methods, helpers and tests. A filename, typed method, or sibling resource alone does not establish layout.
- Rule: For maintenance, keep the target's existing layout: a service-root resource stays in its service package; an already-migrated resource stays in its resource package. A new field, method, test, or file for an existing resource is not a new resource. Do not require a package migration unless that is the change being made.
- Rule: For a new resource on a provider revision using the per-resource layout, or an explicit migration to that layout, use `internal/services/{{SERVICE_NAME}}/resources/{{RESOURCE_NAME}}/` and register the resource from its service. A flat sibling is not a template for placing a new resource in the service root. On older revisions, use the reviewed checkout's contributor guidance and registration evidence rather than retroactively applying a newer layout.
- Rule: A small resource can start in `resource.go`. Review the implemented methods and applicable companions, not the number of files: do not require a file for every method or an Update file for a resource without Update. Splitting files does not change SDK, identity, import, state, or test obligations. If the registration, package or change intent cannot be established, state what evidence is missing rather than treating an example filename as a requirement.
- Rule: For a [flat-to-package move](./migration-guide.instructions.md#reviewing-a-flat-to-package-typed-resource-move), compare the old and new registrations and behavior for the same Terraform type. Assess any behavioral change separately from the move. A package move alone is neither an SDK conversion nor a reason to require a state upgrader.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - Upstream `hashicorp/terraform-provider-azurerm/contributing/topics/high-level-overview.md` distinguishes the service-root layout from per-resource packages and describes the responsibilities of the files in each resource package.
  - Upstream `hashicorp/terraform-provider-azurerm/contributing/topics/guide-new-resource.md` scaffolds a new resource in its own package, starts in `resource.go`, and splits files as it grows.

### IMPL-WF-001C: Give shared behavior one implementation
- Rule: Match each [expand and flatten mapping](./implementation-guide.instructions.md#expandflatten-function-patterns) to the caller's actual values, the Azure SDK fields, and the final state writer. Distinguish a decoded model field from direct Plugin SDK `ResourceData` access, even within a typed resource. Check the resulting request and state for all applicable elements and meaningful zero values, including before and after a migration. A successful conversion alone does not prove parity.
- Rule: Before adding, changing or moving a transformation, trace its callers and look for an existing implementation. Compare the inputs, defaults, handling of absent and empty values, errors and required request or state output. Reuse one implementation for equivalent behavior. Share only the common part when callers differ; keep lifecycle decisions such as whether to send a reset with the caller. Do not infer equivalence from names or similar code. If the required behavior is unclear, identify the missing evidence before consolidating.
- Rule: Within a resource package, use the same expander for equivalent Create and Update mappings and the same flattener for resource Read and List state. Reuse compatible mappings for data sources without imposing managed-state semantics on lookups. For callers in different packages, check existing service helpers first. Use a common package both can import without a cycle, not a dependency from a resource on its registering service.
- Rule: When authoring a new split resource or explicitly migrating to the split layout under `IMPL-WF-001B`, follow these [helper placement conventions](./implementation-guide.instructions.md#helper-ownership-in-a-split-package): keep single-operation helpers with that operation, use `r_expand.go` and `r_flatten.go` for shared resource-package mappings, keep the typed `CustomizeDiff()` method in `r_schema.go` and put extracted diff helpers in `r_customizediff.go`. Keep simple checks inline and apply `IMPL-SCHEMA-005` to field validators. Do not create empty files or forwarding wrappers.
- Rule: A small scaffold may stay in `resource.go`. During maintenance, preserve established placement and reuse the existing owner rather than copying it or moving unrelated code. These are authoring defaults, not merge requirements. For review, assess the behavior and risk under `REVIEW-SCOPE-005`.
- **Provenance**: Local safeguard.
- **Evidence**:
  - `hashicorp/terraform-provider-azurerm/contributing/topics/guide-list-resource.md` shares the resource Read flattener with List. The layout guides cited in `IMPL-WF-001B` do not prescribe all helper filenames.
  - The [decoder](https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/sdk/resource_decode.go#L231) and [encoder](https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/sdk/resource_encode.go#L103) convert nested collections. [ResourceMetaData](https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/sdk/resource.go#L207) also exposes `ResourceData` for operations the model cannot cover.
  - The provider uses both a [dedicated expander file](https://github.com/hashicorp/terraform-provider-azurerm/blob/9b857752adca1691e6f0daad7cf519e254452f3c/internal/services/apimanagement/resources/api_management/r_expand.go#L169) and a [Create-local declaration](https://github.com/hashicorp/terraform-provider-azurerm/blob/9b857752adca1691e6f0daad7cf519e254452f3c/internal/services/privatednsresolver/resources/private_dns_resolver_forwarding_rule/r_create.go#L75) [called by Update](https://github.com/hashicorp/terraform-provider-azurerm/blob/9b857752adca1691e6f0daad7cf519e254452f3c/internal/services/privatednsresolver/resources/private_dns_resolver_forwarding_rule/r_update.go#L59). A [typed diff method](https://github.com/hashicorp/terraform-provider-azurerm/blob/9b857752adca1691e6f0daad7cf519e254452f3c/internal/services/apimanagement/resources/api_management_workspace_api_version_set/r_schema.go#L78) lives with the schema. `r_customizediff.go` is a toolkit choice, not a published upstream requirement.

### IMPL-WF-002: New resources must include resource identity and list-resource planning
- Rule: For new managed resources, plan and implement Resource Identity and, by default, a corresponding list resource. Identity is a prerequisite for listing.
- Rule: If a new resource genuinely cannot support listing because no list API exists or the upstream provider workflow allows an exception, do not silently omit the list resource; explain the reason and use the maintainer-reviewed exception path instead.
- Rule: Treat the upstream `allow-without-list` and `list-not-supported` labels as exception handling, not as the default workflow.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - Upstream contributor guidance in `hashicorp/terraform-provider-azurerm/contributing/topics/guide-new-resource.md` Step 5 and Step 6 says Resource Identity and List Resource implementations are mandatory for all new resources
  - `hashicorp/terraform-provider-azurerm/contributing/topics/guide-list-resource.md` describes the `list-not-supported` exception. The [filename check](https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/scripts/checks/enforce-list-for-new-resources.sh) targets `*_resource.go` and `*_resource_list.go`; it does not establish coverage of a [split list implementation](https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/network/resources/virtual_network/list.go).

### IMPL-WF-002A: Existing resources retrofitting list support should add the full companion set together
- Rule: When adding list support to an existing resource, plan Resource Identity, the list implementation in the parent's layout (`IMPL-WF-001B`), service registration, list-query acceptance coverage, and list-resource docs as one workflow.
- Rule: Do not treat list registration, list tests, or list-resource docs as optional follow-up work when the change is explicitly adding list support to an existing resource.
- **Provenance**: Inferred maintainer convention.
- **Evidence**:
  - Upstream contributor guidance in `hashicorp/terraform-provider-azurerm/contributing/topics/guide-list-resource.md` describes the full list-resource workflow: identity prerequisite, implementation, tests, and docs
  - Upstream provider PR `hashicorp/terraform-provider-azurerm#32192` (`List and identity implementation - azurerm_web_pubsub_custom_certificate`) is a concrete example of retrofitting an existing resource with Resource Identity, list implementation, list tests, and list-resource docs together

### IMPL-WF-002B: Create-time import checks must honor the overwrite feature gate
- Rule: When a typed or untyped Create performs a lookup solely to require import of an existing object, skip both that lookup and the import rejection when `SkipImportCheckOnCreateAndAllowOverwritingExistingResources` is enabled. This does not bypass reads required for other purposes.
- Rule: With overwrite disabled, continue Create on a not-found response, return any other lookup failure, and report a found object as requiring import. Use the feature accessor supported by the provider checkout.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - Upstream contributor guidance in `hashicorp/terraform-provider-azurerm/contributing/topics/guide-new-resource.md` guards the typed existence lookup and `metadata.ResourceRequiresImport(...)` together with the overwrite flag.
  - The provider's [untyped Resource Group Create](https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/resource/resources/resource_group/r_create.go#L33) guards its lookup and `tf.ImportAsExistsError(...)` the same way.

### IMPL-WF-002C: Callback-based create flows must set identity when Resource Identity is supported
- Rule: When a create flow uses a callback-based `...CreateCallbackThenPoll(...)` or equivalent helper and the resource supports Resource Identity, use `sdk.SetIDAndIdentityCallback(meta, &id, d)` or an equivalent callback that sets both the Terraform ID and resource identity during create.
- Rule: Do not use a callback that only sets the Terraform ID, and do not defer identity population until after polling completes, when the resource implements Resource Identity.
- Rule: Non-callback create flows should continue to set identity data immediately after `metadata.SetID(id)` or the untyped equivalent in create.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - Upstream contributor guidance in `hashicorp/terraform-provider-azurerm/contributing/topics/guide-resource-identity.md` says Resource Identity data must be set right after the `id` attribute during create to prevent `Missing Resource Identity After Create` errors.
  - That same upstream guide explicitly says that when a resource uses a `CallbackThenPoll` method, the callback should be updated to `SetIDAndIdentityCallBack`, and the untyped example shows `sdk.SetIDAndIdentityCallback(meta, &id, d)`.

### IMPL-WF-003: New resources must include the required documentation companions
- Rule: For new resources, plan and implement the primary resource documentation and the corresponding list-resource documentation when a list resource is required.
- Rule: Place list-resource docs under `website/docs/list-resources/` and treat them as part of the default new-resource workflow, not as an optional follow-up.
- Rule: If a new resource is using the maintainer-reviewed exception path that omits the list resource, explicitly document that exception in the PR rather than silently skipping the list-resource docs.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - Upstream contributor guidance in `hashicorp/terraform-provider-azurerm/contributing/topics/guide-new-resource.md` Step 10 says new resources must add documentation for the resource
  - Upstream contributor guidance in `hashicorp/terraform-provider-azurerm/contributing/topics/guide-list-resource.md` Step 7 says list resources require manual documentation under `website/docs/list-resources/`
  - The same upstream workflow now makes list resources mandatory for all new resources unless a maintainer applies the documented exception path

### IMPL-WF-004: Ephemeral resources must follow the framework ephemeral pattern
- Rule: Use `sdk.EphemeralResource` in the owning service's established layout. Follow the ephemeral factory to its implementation, whether in the service package or a resource subpackage.
- Rule: Ephemeral resources should use `Metadata`, `Configure`, `Schema`, and `Open` rather than CRUD lifecycle methods.
- Rule: Register new ephemeral resources through the service `Registration.EphemeralResources()` hook.
- Rule: Include `website/docs/ephemeral-resources/` documentation and acceptance tests alongside the implementation under `TEST-WF-004`.
- **Provenance**: Inferred maintainer convention.
- **Evidence**:
  - Upstream provider implementation in `hashicorp/terraform-provider-azurerm/internal/sdk/ephemeral_resource.go`
  - The [service registration](https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/keyvault/registration.go) references the [factory in the resource package](https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/keyvault/resources/key_vault_secret/ephemeral.go).
  - Upstream provider docs in `hashicorp/terraform-provider-azurerm/website/docs/ephemeral-resources/key_vault_secret.html.markdown`

### IMPL-WF-005: Provider-defined functions must follow the internal provider-function pattern
- Rule: Implement provider-defined functions under `internal/provider/function/` using the `terraform-plugin-framework/function.Function` pattern.
- Rule: Provider-defined functions should implement `Metadata`, `Definition`, and `Run`, and should expose their name, arguments, and return shape through `Definition`.
- Rule: Treat `website/docs/functions/` docs and `internal/provider/function/*_test.go` coverage as the required companions for a new provider-defined function.
- **Provenance**: Inferred maintainer convention.
- **Evidence**:
  - Upstream provider implementation in `hashicorp/terraform-provider-azurerm/internal/provider/function/parse_resource_id.go`
  - Upstream provider implementation in `hashicorp/terraform-provider-azurerm/internal/provider/function/normalise_resource_id.go`
  - Upstream provider docs in `hashicorp/terraform-provider-azurerm/website/docs/functions/parse_resource_id.html.markdown`
  - Upstream provider docs in `hashicorp/terraform-provider-azurerm/website/docs/functions/normalise_resource_id.html.markdown`

### IMPL-WF-006: Select a stable ARM API version for the service
- Rule: Prefer a single stable ARM API/SDK version per service. If a feature needs a newer version, first submit a separate PR to upgrade the service and verify that its acceptance tests pass before adding the feature.
- Rule: A new preview API exception requires a compelling reason a stable API cannot be used, a service commitment to avoid breaking changes affecting provider users, a specific near-term stable release date committed by the service team, a named contact with deep API knowledge, and agreement between Microsoft and HashiCorp. A feature's preview status is not sufficient. Evaluate schema exposure separately under `IMPL-SCHEMA-007`.
- Rule: Record an approved exception in `internal/tools/preview-api-version-linter/exceptions.yml`, sorted by `module`, `service`, then `version`. Run `go run internal/tools/preview-api-version-linter/main.go` after adding an exception or removing a flagged preview dependency.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - `hashicorp/terraform-provider-azurerm/contributing/topics/guide-api-version.md` under `Avoid preview versions`, `Obtaining exception to use preview API`, and `Avoid mixing API versions within the same service`.

### IMPL-WF-007: Preserve operation deadlines and polling behavior
- Rule: Trace the request and its completion condition in the checkout's client. Distinguish a [request retry](./error-patterns.instructions.md#request-retries-and-polling) from waiting for an accepted operation. A 429 alone does not justify a custom poller. Do not resubmit an accepted write to check its status.
- Rule: Check the request error first. If the helper already waits for completion, do not poll for that same condition again. Use an existing SDK poller directly. For a service `pollers.PollerType`, use `pollers.NewPoller` unless the operation requires a different error policy. Verify which errors are retryable before enabling or removing retries. Call the resulting poller's `PollUntilDone(ctx)` method and propagate its error.
- Rule: Preserve the [operation context](./error-patterns.instructions.md#timeout-error-handling), including its deadline and cancellation, through the request and polling. If a separate check has a shorter budget, keep it within the operation deadline. Do not restart the operation timeout after the request.
- Rule: Establish the service's pending, successful, failed and cancelled outcomes before mapping them. A terminal failure or cancellation must surface as an error, not as pending or success. For a migration, preserve the initial delay, subsequent intervals, timeout budget, completion criteria and error behavior. If parity is unclear or requires a behavior change, identify the gap and obtain approval before changing it.
- **Provenance**: Local safeguard.
- **Evidence**:
  - `hashicorp/terraform-provider-azurerm/contributing/topics/guide-new-resource.md` points to a [custom status check](https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/maps/custompollers/maps_account_poller.go). Its [caller](https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/maps/resources/maps_account/r_create.go) sets the initial delay separately from the interval returned by `Poll`.
  - The vendored [interface](https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/vendor/github.com/hashicorp/go-azure-sdk/sdk/client/pollers/interface.go) and [polling loop](https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/vendor/github.com/hashicorp/go-azure-sdk/sdk/client/pollers/poller.go) define the result, terminal errors and deadline check. A [generated client](https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/vendor/github.com/hashicorp/go-azure-sdk/resource-manager/network/2025-07-01/virtualnetworks/method_createorupdate.go) exposes both a response poller and helpers that wait internally.
  - A [pre-delete check](https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/resource/custompollers/resource_group_prevent_delete_poller.go) returns an in-progress result with an error while children are visible. Its [caller](https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/resource/resources/resource_group/r_delete.go) explicitly enables retries for that check, not for the subsequent delete. This illustrates the error policy, not a template for choosing the parent context.

### IMPL-WF-008: Preserve fresh observations when reusing lookup results
- Rule: Reuse a response only where the caller can use the same snapshot. Do not substitute a cached model or cached absence for a required current observation during refresh, import, a data source lookup, an existence check, a read-modify-write update, or polling. Preserve the operation's handling of absence and other errors. An unexpired entry alone does not establish freshness.
- Rule: Before [caching across calls](./performance-optimization.instructions.md#caching-strategies), identify which callers can share the result, what can change it, and how each caller obtains sufficiently current data. Account for the configured client, request scope, and concurrent or external changes where relevant. If freshness or isolation cannot be established, use the authoritative lookup.
- **Provenance**: Local safeguard.
- **Evidence**:
  - `hashicorp/terraform-provider-azurerm/contributing/topics/guide-new-resource.md` and `hashicorp/terraform-provider-azurerm/contributing/topics/guide-new-data-source.md` distinguish managed Read from a data source lookup on not-found. `hashicorp/terraform-provider-azurerm/contributing/topics/best-practices.md` starts a PUT update from the existing remote object.
  - The [typed wrapper](https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/sdk/wrapper_resource.go#L121) calls Read after a successful Update. A [readiness poller](https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/resource/custompollers/resource_group_create_poller.go#L52) needs consecutive observations.
  - `hashicorp/terraform-provider-azurerm/contributing/topics/guide-list-resource.md` shares the Read flattener with List and allows supplementary lookups. This [List implementation](https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/resource/resources/resource_group/list.go#L91) can flatten the returned items directly.

### IMPL-WF-009: Establish ownership before ordering operations
- Rule: Trace each object, setting, or association to its Terraform owner (`IMPL-WF-001A`). For new functionality, weigh independent identity and lifecycle, API operations, permissions, and team boundaries. An Azure child path alone does not decide whether to inline or separate it. If ownership is unclear, ask a maintainer before choosing.
- Rule: Leave creation and destruction of separately managed resources to Terraform's dependency graph. Trace both expression references and the HCL `depends_on` meta-argument. Prefer references where they express the dependency; use `depends_on` for verified hidden dependencies. Neither transfers ownership.
- Rule: Within one operation, [sequence the API calls](./performance-optimization.instructions.md#resource-dependency-optimization) it owns so each prerequisite succeeds before dependent work starts (`IMPL-WF-007`). Do not assume calls are safe to parallelize just because their Terraform resources share no ordering edge.
- Rule: Where inline and standalone management are both supported, preserve externally managed settings when the inline configuration is absent. Check explicit removal separately against the target schema and plan. For writers sharing a remote object, verify that each changes only what it owns, including on detach. Account for overlapping reads and writes under `IMPL-WF-008` and `IMPL-PATCH-002`.
- **Provenance**: Local safeguard.
- **Evidence**:
  - `hashicorp/terraform-provider-azurerm/contributing/topics/guide-new-resource-vs-inline.md` gives design heuristics and explicitly protects externally created properties under `Both inline and separate`. An [acceptance scenario](https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/network/resources/network_security_group/resource_test.go#L67) distinguishes omission from an explicit empty collection.
  - Terraform [builds and walks the graph](https://developer.hashicorp.com/terraform/internals/graph) using references and [explicit dependencies](https://developer.hashicorp.com/terraform/language/meta-arguments/depends_on). Compare a [provider-owned follow-up after Create](https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/storage/resources/storage_account/r_create.go#L215) with an [association that reads again after locking](https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/network/resources/subnet_network_security_group_association/r_create.go#L88).

### IMPL-WF-010: Preserve results and errors across pages and streams
- Rule: Trace the [reader or pager](./performance-optimization.instructions.md#memory-efficient-data-processing) through the configured client to the caller. Preserve the requested scope, filters, and result limits. Process each required item once, including valid final data. Follow the actual continuation and error contract. Do not report a failed or cancelled enumeration as a successful empty or partial result.
- Rule: For a Terraform List iterator, stop when `push` returns false. Report a fatal iteration error through a diagnostic result and return. Keep API calls within the operation deadline (`IMPL-WF-007`). If the wrapper cancels its context before iteration, capture its deadline before returning and use a new context with that same deadline for deferred requests. Do not detach ordinary requests from a live operation context.
- Rule: Before recommending a memory optimization, distinguish what the client buffers from what Terraform needs to retain. Base tuning such as forced garbage collection on measurements of the affected workload, not a fixed item count.
- **Provenance**: Local safeguard.
- **Evidence**:
  - `hashicorp/terraform-provider-azurerm/contributing/topics/guide-list-resource.md` shows result delivery and the `Cancelled Context` exception. Compare the [List wrapper](https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/sdk/list_resource.go#L68) with a [deferred lookup](https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/servicebus/resources/servicebus_queue/list.go#L80).
  - A [generated List](https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/go-azure-sdk/resource-manager/resources/2023-07-01/resourcegroups/method_list.go#L70) calls [ExecutePaged](https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/go-azure-sdk/sdk/client/client.go#L664) before returning. Another [data source](https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/appconfiguration/resources/app_configuration_keys/data_source.go#L179) checks for errors as it advances. Go specifies separate contracts for [iterators](https://pkg.go.dev/iter#Seq), [byte readers](https://pkg.go.dev/io#Reader), and [blocking garbage collection](https://pkg.go.dev/runtime#GC).

## Schema and mapping

### IMPL-SCHEMA-001: Schema requirements must match real behavior
- Rule: `Required`, `Optional`, `Computed`, and validation behavior must reflect real API requirements and established provider conventions.
- Rule: Do not change requiredness, defaults, or accepted values without evidence. An organization's policy alone does not establish a provider requirement. Check the effect on existing resources, including replacement, before introducing a default or narrowing validation (`IMPL-SCHEMA-019`).
- Rule: For [compliance controls](./security-compliance.instructions.md#compliance-validation), validate the target operation's supported settings and prerequisites. Distinguish a configured control from an assessment result. Preserve the reported status and its scope without inferring broader compliance or noncompliance.
- Rule: For [encryption and TLS settings](./security-compliance.instructions.md#encryption-and-data-protection), distinguish a service guarantee, a provider default, and an explicit user choice for each layer and operation.
- Rule: For [network inputs](./security-compliance.instructions.md#network-security), verify the accepted schemes, address forms, and port syntax for each field before selecting a validator. Distinguish what a rule matches from what it does. A source prefix alone does not establish that a rule grants access.
- Rule: For [location and data placement](./security-compliance.instructions.md#data-residency-and-sovereignty), distinguish deployment location, configured replicas, backup settings, and service-reported locations where applicable. Enforce only verified constraints for the target service, operation, and Azure environment. Normalizing or validating a location name does not establish service availability, data residency, or sovereignty.
- Rule: For [path inputs](./security-compliance.instructions.md#path-traversal-prevention), trace the consumer before choosing validation. Preserve supported local file paths and use the service's syntax for remote names. If local file access must stay within a designated directory, enforce that boundary at the file operation on the supported platforms. A string check alone does not establish filesystem containment.
- Rule: Prefer `Optional` with a schema `Default` for a consistent service default. When `Optional` + `Computed` is necessary, for example for a location-dependent default or a compatibility alias, put a `// NOTE: O+C ` comment explaining why between `Optional` and `Computed`. Preserve shipped behavior under `IMPL-SCHEMA-019`.
- Rule: Distinguish omission on Create from [removal after configuration](./schema-patterns.instructions.md#optionalcomputed-field-testing). Check what Terraform plans with prior state. An omitted computed argument can retain its previous value without calling Update. Verify whether the target intentionally relinquishes management, requires an explicit clear, or promises a reset. For a promised reset, trace how removal alone triggers it through the plan, write, and Read. An unrelated update must not be necessary.
- Rule: Compare related variants by supported behavior. Align validation, conditional requirements and defaults where the constraints match. Preserve verified API, platform or mode differences. A shared field name does not establish parity, and different `CustomizeDiff` implementations alone do not establish a defect.
- Rule: When a verified capability or parent setting excludes a requested combination, validate the combination rather than silently dropping the request or substituting `false`. Check the resulting configuration even when only the tier or parent changes. Apply `IMPL-SCHEMA-013` to unresolved inputs and `IMPL-SCHEMA-008` to omission and removal.
- **Provenance**: Local safeguard.
- **Evidence**:
  - `hashicorp/terraform-provider-azurerm/contributing/topics/guide-breaking-changes.md` covers adding a property with a default. The provider preserves an [additional encryption layer](https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/storage/resources/storage_account/r_schema.go#L667) during a [key change](https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/storage/resources/storage_account/r_update.go#L125). Compare [default key selection](https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/storage/resources/storage_account/r_expand.go#L48) with a [required key source](https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/storage/resources/storage_encryption_scope/r_schema.go#L33).
  - The [single-choice TLS validator](https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/storage/resources/storage_account/r_schema.go#L274) and [multi-choice TLS validator](https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/servicebus/resources/servicebus_namespace/r_schema.go#L101) default to the same protocol version.
  - `hashicorp/terraform-provider-azurerm/contributing/topics/schema-design-considerations.md` calls for matching IP, port, and URI validators. Compare [two URI roles in one block](https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/monitor/resources/monitor_action_group/r_schema.go#L184), a [single port](https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/loadbalancer/resources/lb_probe/r_schema.go#L38), and a [deny rule with wildcard addresses and ports](https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/network/resources/network_security_rule/resource_test.go#L261).
  - `hashicorp/terraform-provider-azurerm/contributing/topics/guide-new-resource.md` explains location normalization on Read. [Location validation](https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/vendor/github.com/hashicorp/go-azure-helpers/resourcemanager/location/validation.go#L18) is best effort. Compare [explicit replication locations](https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/cosmos/resources/cosmosdb_account/r_create.go#L59) and [backup redundancy](https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/cosmos/resources/cosmosdb_account/r_expand.go#L170) with [computed location outputs](https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/storage/resources/storage_account/r_schema.go#L739).
  - Compare an [optional retention policy](https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/storage/resources/storage_account/r_schema.go#L462), [profile prerequisites](https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/databricks/resources/databricks_workspace/resource.go#L98), and a [computed assignment status](https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/policy/resources/policy_virtual_machine_configuration_assignment/data_source.go#L63). Each describes a different operation, not a general regulatory check.
  - The [provider schema](https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/storage/resources/storage_share_file/resource.go#L33) and [Create path](https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/storage/resources/storage_share_file/r_create.go#L93) distinguish a remote directory from a local source file. Go documents the difference between [lexical checks](https://pkg.go.dev/path/filepath#IsLocal) and [rooted file access](https://pkg.go.dev/os#Root).
  - `hashicorp/terraform-provider-azurerm/contributing/topics/best-practices.md` under `Setting Properties to Optional + Computed` describes alternatives, justified uses, the explanatory comment, and the difference between omission and explicit clearing. Tracing the plan separately is a toolkit safeguard.
  - `hashicorp/terraform-provider-azurerm/contributing/topics/schema-design-considerations.md` ties validation to accepted API inputs. The [Linux](https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/compute/resources/linux_virtual_machine/r_schema.go) and [Windows](https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/compute/resources/windows_virtual_machine/r_schema.go) schemas use different `computer_name` validators and different `admin_password` constraints.

### IMPL-SCHEMA-002: Order schema declarations by ID, then by field role
- Rule: In a resource or data source schema, declare the arguments that form its ID first, with the last user-specified segment first, followed by its parent arguments. Determine these from the object's ID construction or lookup; do not assume every object has `name` or `resource_group_name`.
- Rule: Next place `location` when it is an argument, then the remaining required arguments alphabetically, then optional arguments alphabetically.
- Rule: When `tags` is an argument, list it last in the arguments section.
- Rule: Place computed-only fields after the arguments, in `Attributes()` for typed implementations. Sort them alphabetically, except that the typed data source guide places computed `tags` last in `Attributes()`.
- Rule: This is declaration order, not Go map iteration order. When adding a field to an existing schema, place the addition without reordering unrelated fields.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - Upstream contributor guidance in `hashicorp/terraform-provider-azurerm/contributing/topics/guide-new-resource.md` gives the ID, location, required, optional, and computed sequence for typed and untyped resources
  - Upstream contributor guidance in `hashicorp/terraform-provider-azurerm/contributing/topics/guide-new-data-source.md` describes the corresponding sequence and the `tags` exception for data sources

### IMPL-SCHEMA-003: Generic fallback validators are last-resort, not the target state
- Rule: Validate strings against the accepted pattern, enum, length, ID, or format. Use `validation.StringIsNotEmpty` alone for non-empty free text when there is no more specific constraint.
- Rule: For numeric API arguments, establish the [unit and accepted values](./schema-patterns.instructions.md#consistency-across-resources) for the target operation under `IMPL-EVID-002`. Use `IntBetween` or `FloatBetween` for inclusive ranges and a set validator for discrete choices. Use `IntAtLeast` or `FloatAtLeast` alone only for a verified minimum with no upper bound. An unknown maximum is not evidence of an unbounded range.
- Rule: Check constraints in the units Terraform accepts, accounting for any conversion to and from the API. Do not infer bounds from a numeric SDK type or a similarly named field. Apply `IMPL-SCHEMA-019` before tightening existing validation.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - `hashicorp/terraform-provider-azurerm/contributing/topics/schema-design-considerations.md` under `Validation` distinguishes fixed sets, bounded numbers, minimum-only numbers, and free text. Its examples contrast bounded storage size with minimum-only parallelism.
  - `hashicorp/terraform-provider-azurerm/contributing/topics/guide-new-fields-to-resource.md` describes minimum string validation. `hashicorp/terraform-provider-azurerm/contributing/topics/guide-breaking-changes.md` lists more restrictive validation under `Breaking Schema Changes and Deprecations`.

### IMPL-SCHEMA-004: Prefer SDK PossibleValues helpers for enum validation unless the real accepted subset is narrower
- Rule: Compare the SDK's `PossibleValuesFor...` result with the values practitioners can configure, not just the values Azure accepts. Apply `IMPL-SCHEMA-008` first. Prefer the helper in `validation.StringInSlice(...)` only when the sets match.
- Rule: If the SDK helper returns values that are broader than what the specific resource, API path, or service behavior actually accepts, define the narrowed validation set from evidence instead of blindly using the full SDK helper output.
- Rule: Do not mix enum values from unrelated services or discriminator types into a field's validation list simply because they appear in the same SDK or provider tree.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - `hashicorp/terraform-provider-azurerm/contributing/topics/schema-design-considerations.md` under `Validation` and `The None value or similar` shows why a configurable subset can exclude an API default.
  - Upstream contributor guidance in `hashicorp/terraform-provider-azurerm/contributing/topics/guide-new-fields-to-resource.md` says appropriate validation should be added for new properties and stronger patterns should be used when they can be determined

### IMPL-SCHEMA-005: Prefer inline composition; extract only genuinely complex bespoke validation
- Rule: Check similar fields, the generated SDK, `commonids`, `internal/tf/validation` and the service's `validate` package for a matching validator first. Use it directly, or compose existing helpers in the schema when together they express the constraint.
- Rule: Prefer inline helper composition even when it uses nested combinators. Do not create a custom wrapper function, a service-local `validate/` file, or a wrapper-only unit test merely to move an understandable composition away from the schema.
- Rule: If no helper or clear composition fits, keep a short, self-contained single-field check inline. A single parse is not automatically complex. This does not authorize inline feature switches for next-major schema changes (`IMPL-SCHEMA-019`).
- Rule: Move validation into the same service's `validate/` folder only when the constraint requires genuinely complex bespoke logic that cannot remain clear through composition of established helpers, for example substantial custom control flow, loops, or multi-stage checks.
- Rule: Name genuinely complex validator files for the validated subject where practical, for example `validate/{{VALIDATOR_SUBJECT}}.go`, and add the matching unit test file such as `validate/{{VALIDATOR_SUBJECT}}_test.go`.
- Rule: Do not leave genuinely complex bespoke validation in a long anonymous inline `ValidateFunc` closure. Conversely, do not treat nested helper composition as bespoke logic solely because it spans several lines.
- Rule: Existing legacy validator placement or legacy inline validation outside the changed scope is not, by itself, a migration issue that requires churn-only refactoring.
- **Provenance**: Inferred maintainer convention.
- **Evidence**:
  - `hashicorp/terraform-provider-azurerm/contributing/topics/schema-design-considerations.md` under `Validation` identifies existing validator sources. A [localized date check](https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/network/resources/custom_ip_prefix/r_schema.go#L52) illustrates the inline form, not a reason to bypass a matching helper.
  - Accepted maintainer review precedent in `https://github.com/hashicorp/terraform-provider-azurerm/pull/33023#discussion_r3779746650` requested replacing a custom validator and its unit test with inline `validation.All(...)` and `validation.Any(...)` composition
  - Merged upstream implementation in `https://github.com/hashicorp/terraform-provider-azurerm/commit/e4dbe7e66af3ea58f7919b77c3d13b9da924ea97` applies that inline composition after maintainer approval
  - Current workspace regression fixtures retain service-local validator files with matching unit tests for genuinely complex bespoke logic while protecting readable inline helper composition

### IMPL-SCHEMA-006: Normalize resource IDs before setting them into state
- Rule: Choose the parser by the ID's source, not the lifecycle operation. Use the normal typed validator and parser for configured IDs and preserve the registered importer's input checks. Do not relax user input validation to handle Azure response casing. Parse canonical state with the normal typed parser.
- Rule: Always parse resource IDs returned by Azure case-insensitively, including during import and refresh. Verify that the matching SDK or `commonids` parser accepts case variations in static segments. Apply this to full IDs, nested ID properties and separately parsed scopes. A state migration correcting known legacy casing can use the same tolerant parsing on the affected stored value.
- Rule: Propagate parse failures. Write the typed helper's canonical `.ID()` to state. For outbound requests, pass the constructed or parsed typed ID to the client, or its `.ID()` when a string is required. Do not compare, store or forward raw Azure ID strings in place of parsing, or lowercase user-supplied names to normalize static segments.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - `hashicorp/terraform-provider-azurerm/contributing/topics/guide-resource-ids.md` distinguishes argument and import validation from normalization of Azure properties and scopes before writing state.
  - The [vendored ID helpers](https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/vendor/github.com/hashicorp/go-azure-helpers/resourcemanager/commonids/storage_account.go) use strict parsing for validation and expose a separate insensitive parser for API responses. The [identity importer](https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/tf/pluginsdk/imports.go) parses a supplied ID with `false`; a [legacy state upgrade](https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/resource/resources/resource_group_template_deployment/migration/resource_group_template_deployment_v0_to_v1.go) explicitly repairs historical casing.

### IMPL-SCHEMA-007: Preview fields should not be surfaced until they are GA
- Rule: Do not expose preview-only Azure fields in provider schema until they reach General Availability unless there is explicit, evidence-backed approval to do otherwise.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - Upstream contributor guidance in `hashicorp/terraform-provider-azurerm/contributing/topics/schema-design-considerations.md` under `Preview Fields`
  - That guidance says preview fields should not be supported until they reach GA status

### IMPL-SCHEMA-008: Represent Azure `None`-style defaults as omission/null in schema design
- Rule: For a new configurable argument, including `Optional` with `Computed`, check whether an API value such as `None`, `Off`, or `Default` has the same effect as omitting the argument. If so, use Terraform omission/null instead of accepting or defaulting to that literal in the schema. Translate omission to the representation the operation needs and map the returned default back to no selection. For a computed-only attribute, report the value returned by Azure, including `None`.
- Rule: Establish equivalence for the specific field under `IMPL-EVID-002` and `IMPL-SCHEMA-001`. Preserve distinct choices such as disabling rather than inheriting, and existing supported inputs under `IMPL-SCHEMA-019`. A [child default](./schema-patterns.instructions.md#enhanced-none-value-conversion-pattern) does not establish that its entire block is absent. A SKU supporting a feature does not establish its default.
- Rule: Verify how Create expresses omission and how Read represents the result, including on import. Check removal separately under `IMPL-PATCH-001` and `IMPL-PATCH-002`; neither a nil pointer nor a normalized state value proves that the previous setting was cleared.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - Upstream contributor guidance in `hashicorp/terraform-provider-azurerm/contributing/topics/schema-design-considerations.md` under `The None value or similar`
  - The `shutdown_on_idle` example converts one configurable default. The following note explicitly preserves computed-only values. The `SKU fields` section explains that SKU implementations vary.

### IMPL-SCHEMA-009: Array schema should use `MinItems` and `MaxItems` when API constraints are known
- Rule: When API constraints define list cardinality, set `MinItems` and `MaxItems` in the Terraform schema instead of leaving cardinality implicit.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - Upstream contributor guidance in `hashicorp/terraform-provider-azurerm/contributing/topics/schema-design-considerations.md` under `Array fields with MinItems and MaxItems`
  - That guidance says array fields should use `MinItems` and `MaxItems` to provide clear validation feedback

### IMPL-SCHEMA-010: Optional `TypeList` blocks with no required nested fields need explicit non-empty validation
- Rule: Check each configurable `pluginsdk.TypeList` block independently. If it has no required child, require at least one configured child when the block is present. Keep an optional block omissible. A required field in its parent, a sibling block, a default, or a list length check does not satisfy this requirement.
- Rule: Use `AtLeastOneOf` on the participating optional fields when they may coexist, or `ExactlyOneOf` for a verified exclusive choice. Validate presence, not truthiness. Use [singleton paths](./schema-patterns.instructions.md#optional-blocks-and-capability-checks) only where supported. For repeated elements, enforce the constraint per element rather than checking only index zero.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - Upstream contributor guidance in `hashicorp/terraform-provider-azurerm/contributing/topics/schema-design-considerations.md` under `Validation for TypeList fields with no Required fields`
  - The example places the same `AtLeastOneOf` paths on both children. The [SDK path check](https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/schema.go#L1210) limits traversal to singleton lists.

### IMPL-SCHEMA-011: Flatten single-property `MaxItems: 1` blocks unless there is evidence to keep the wrapper
- Rule: When a `MaxItems: 1` nested block contains only a single user-meaningful property, prefer flattening it into the parent schema instead of preserving a wrapper block by default.
- Rule: Keep the wrapper block only when there is evidence that additional sibling properties are imminent or that the wrapper carries meaningful user-facing semantics.
- Rule: When deliberately preserving that single-property wrapper, add a short inline comment at the schema site explaining why the block remains unflattened.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - Upstream contributor guidance in `hashicorp/terraform-provider-azurerm/contributing/topics/schema-design-considerations.md` under `Flattening nested properties`
  - That guidance says single-property `MaxItems: 1` wrappers should usually be flattened unless the service team has confirmed more nested properties are imminent

### IMPL-SCHEMA-012: Portal-required fields should normally be `Required` unless API evidence says otherwise
- Rule: When Azure Portal UX marks a field as required, treat that as a strong signal that the Terraform schema should also make it `Required`.
- Rule: Only downgrade such a field to `Optional` when there is concrete evidence that the API accepts omission and the resource still functions correctly without it.
- Rule: Do not treat portal-required markers as infallible API proof, but do not ignore them without evidence-backed justification.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - Upstream contributor guidance in `hashicorp/terraform-provider-azurerm/contributing/topics/schema-design-considerations.md` under `Required fields in Azure Portal vs API documentation`
  - That guidance says fields marked as required in the Azure Portal should be `Required` in Terraform unless the API accepts omission and still functions

### IMPL-SCHEMA-013: Use `GetRawConfig()` in `CustomizeDiff` when validation must distinguish configured values from unknown or zero values
- Rule: When validation depends on what the user configured, use the Plugin SDK diff: `metadata.ResourceDiff.GetRawConfig()` in typed `CustomizeDiff` or `diff.GetRawConfig()` in the untyped callback. Do not substitute CRUD `ResourceData`/`Decode()` or the raw plan for configuration. Use `diff.Get(...)` or `metadata.DecodeDiff(...)` when the effective value suffices and unknowns cannot be confused with zero values. Keep write-only retrieval under `IMPL-SCHEMA-017`.
- Rule: In plan-time code, including `DiffSuppressFunc` and called helpers, guard the actual raw `cty.Value` before traversal or conversion. Establish the expected type, knownness (`IsKnown()`) and non-nullness (`!IsNull()`) before reading lengths, iterating, converting collections or extracting scalars such as `True()` or `AsString()`. Check bounds or key existence before indexing. An existing guarantee on every path to the read suffices.
- Rule: A known collection can contain unknown or null items. Check each [nested value](./azure-patterns.instructions.md#unknown-ctyvalue-traversal-pattern) the decision needs. Use `IsWhollyKnown()` when the whole subtree must be known, not for a [block count](./error-patterns.instructions.md#validation-error-examples). Neither knownness check excludes null. An unrelated guard protects nothing.
- Rule: Distinguish null (no configured value), unknown (even for required inputs), empty collections and explicit `false`, `0` or `""`. Defer only decisions that need an unresolved value. Continue independent checks. Do not infer omission, removal or replacement from an unknown.
- Rule: For new or changed plan checks, verify the outcome for each applicable input above. For SDK conversions, package moves and helper extractions, compare the original and destination paths from each caller to the read. Verify the destination receiver, diagnostics, guards and resulting decisions, not identical syntax. Identify any behavior change separately rather than claiming migration parity.
- Rule: Direct Plugin SDK `GetRawConfigAt(cty.Path)` is also valid for an addressable path. Handle diagnostics before using the result, then guard the value as above. If an ancestor can be unknown, null or empty, inspect it first or use guarded traversal. An unreachable child and a bad path can produce the same diagnostic. Do not discard lookup errors or treat them as null or unknown inputs.
- Rule: Check the target revision's restrictions on `sdk.ResourceMetaData` methods (`GetRawConfig`, `GetRawConfigAt`, `GetRawConfigAsValueMap`, `IsKnownAt`, `IsWhollyKnownAt`, `IsNullAt`). Where reserved for the AzureRM provider team, do not introduce them without confirmed eligibility. This restriction does not cover direct Plugin SDK calls. The boolean wrappers also return `false` on lookup failure.
- Rule: Do not use `pointer.FromEnum(...)` or `pointer.ToEnum[...]` with `diff.Get(...)`, `GetRawConfig()`, decoded schema maps, or other Terraform values inside `CustomizeDiff`; reserve those helpers for the SDK or API enum-pointer boundary.
- **Provenance**: Local safeguard.
- **Evidence**:
  - Upstream contributor guidance in `hashicorp/terraform-provider-azurerm/contributing/topics/best-practices.md` under `Consider the use of GetRawConfig() in CustomizeDiff to handle known-after-apply values` establishes `GetRawConfig()` as the baseline pattern when `d.Get()` or decoded values would make unknowns look unset
  - The [metadata wrappers](https://github.com/hashicorp/terraform-provider-azurerm/blob/9b857752adca1691e6f0daad7cf519e254452f3c/internal/sdk/raw_config.go) document contributor restrictions. The [Plugin SDK diff](https://github.com/hashicorp/terraform-provider-azurerm/blob/9b857752adca1691e6f0daad7cf519e254452f3c/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/resource_diff.go#L491) uses [cty traversal](https://github.com/hashicorp/terraform-provider-azurerm/blob/9b857752adca1691e6f0daad7cf519e254452f3c/vendor/github.com/hashicorp/go-cty/cty/walk.go#L30), which stops at null or unknown parents.
  - [AZR013](https://github.com/katbyte/azproviderlint/blob/v0.20.0/checks/AZR/AZR013_raw_config_unknown_value/README.md) checks selected plan-time reads for `IsKnown()`. It does not establish [null safety](https://github.com/hashicorp/terraform-provider-azurerm/blob/9b857752adca1691e6f0daad7cf519e254452f3c/vendor/github.com/hashicorp/go-cty/cty/value.go#L83) or cover every helper. The wider checks are toolkit safeguards.

### IMPL-SCHEMA-014: Prefer marketed or portal terminology over raw API names when that improves the Terraform UX
- Rule: Use full words, not abbreviations, in [new public Terraform names](./schema-patterns.instructions.md#upstream-property-naming-rules), including arguments, blocks, nested fields, and computed attributes. Apply this to each new key even on an existing resource or data source. An abbreviated SDK member or a shipped sibling is not a naming precedent. Keep established terms and suffixes supported by the naming guide, such as `mtls_required`, `_id`, and `_in_gb`. This rule does not rename Go identifiers or API properties.
- Rule: Compare the same registered Terraform surface and schema path before and after the change. Preserve shipped keys exactly, including abbreviations, during maintenance, SDK conversions, and package moves. A new file or model tag does not make the key new. For an intentional rename, apply `IMPL-SCHEMA-019` to preserve compatibility and apply the new-name rule to the replacement.
- Rule: When the Azure Portal or other primary user-facing Azure surface uses a materially clearer name than the REST API property, prefer that marketed or portal terminology in Terraform schema naming unless there is evidence that another surface is the better user anchor.
- Rule: For new numeric durations and sizes, use `_in_` followed by the Terraform unit, plural for time and singular for size. Omit the unit suffix for strings that carry their own units, including ISO 8601 durations.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - `hashicorp/terraform-provider-azurerm/contributing/topics/reference-naming.md` recommends `virtual_machine` over `vm` and `resource_group_name` over `rg_name`. `hashicorp/terraform-provider-azurerm/contributing/topics/guide-breaking-changes.md` identifies property renames as breaking changes. Enforcing full words on new keys without retroactive renames is the toolkit's application of both guides.
  - `hashicorp/terraform-provider-azurerm/contributing/topics/reference-naming.md` under `General Property Naming Conventions` contrasts `timeout_in_seconds` and `data_storage_size_in_gb` with `duration = "12h"` and `time_to_live = "P1D"`.
  - Upstream contributor guidance in `hashicorp/terraform-provider-azurerm/contributing/topics/schema-design-considerations.md` under `Prefer Azure Portal terminology when it differs significantly from the REST API`
  - That guidance says users should be able to correlate Terraform configuration with the portal experience and should align with Azure CLI instead when the portal is not the primary experience

### IMPL-SCHEMA-015: Group semantically related arguments when a flat schema would scatter one conceptual setting family
- Rule: When a resource has a large set of arguments and the Azure Portal or CLI groups a subset into a coherent settings area, prefer introducing a Terraform block or equivalent grouped shape when that materially reduces cognitive load.
- Rule: Do not preserve a fully flat schema by default when grouping the related settings would make the Terraform surface clearer without hiding real API semantics.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - Upstream contributor guidance in `hashicorp/terraform-provider-azurerm/contributing/topics/schema-design-considerations.md` under `Group semantically related arguments`
  - That guidance says portal or CLI sectioning can justify grouping related Terraform settings to reduce cognitive load even though arguments are otherwise commonly ordered alphabetically

### IMPL-SCHEMA-016: Avoid ambiguous collection-shaped schemas and name configured blocks by their real cardinality
- Rule: When an Azure API models repeated items as a list but multiple entries could target the same semantic slot, redesign the Terraform schema to eliminate ambiguity instead of letting configuration order imply which entry wins.
- Rule: Use singular names for blocks that represent one configured object at a time, even when the underlying schema uses `TypeList` or another repeated container.
- Rule: Use plural names for lists of primitive values and for computed-only collections that return multiple values rather than a single configured object.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - Upstream contributor guidance in `hashicorp/terraform-provider-azurerm/contributing/topics/schema-design-considerations.md` under `Eliminate ambiguity in collection-typed arguments`
  - That guidance says ambiguous collection-based shapes should be redesigned so the Terraform schema does not permit multiple conflicting values for the same conceptual slot
  - Upstream contributor guidance in `hashicorp/terraform-provider-azurerm/contributing/topics/reference-naming.md` under `Singular and Plural Block Property Naming Conventions`
  - That guidance says configured blocks should generally use singular names, while primitive lists and computed multi-value collections should generally use plural names

### IMPL-SCHEMA-017: Write-only attributes must use symmetric schema relationships and a positive version trigger
- Rule: Mark ordinary password arguments and other fields that carry secrets, including computed results, `Sensitive: true`. Determine sensitivity from the value, not the field name alone. This [redacts normal Terraform output](./schema-patterns.instructions.md#sensitive-field-patterns); it does not encrypt or omit values in saved plans or state, or filter provider diagnostics.
- Rule: Distinguish redaction from non-persistence. On Terraform 1.11 or later, `WriteOnly` excludes the argument value from planned and stored resource state. Check separately for copies in other fields. Do not require `WriteOnly` solely because a field is sensitive, or require `Sensitive` on a write-only argument solely because the original field has it.
- Rule: Add a write-only attribute only for a sensitive user-supplied scalar property that is not `ForceNew`, not `Computed`, not a block, map, or unsupported nested collection, and not part of a data source or provider schema.
- Rule: When `<name>_wo` supplements an existing sensitive `<name>` field, set `ConflictsWith: []string{"<name>_wo"}` on `<name>` and `ConflictsWith: []string{"<name>"}` on `<name>_wo` so the two value sources cannot be configured together.
- Rule: Pair `<name>_wo` with an optional integer `<name>_wo_version` trigger. Set `RequiredWith: []string{"<name>_wo_version"}` on `<name>_wo` and `RequiredWith: []string{"<name>_wo"}` on `<name>_wo_version` so either field requires the other.
- Rule: Set `ValidateFunc: validation.IntAtLeast(1)` on `<name>_wo_version`; Plugin SDK v2 persists an omitted optional integer as `0`, so allowing users to configure `0` prevents reliable change tracking.
- Rule: Retrieve the write-only value with `pluginsdk.GetWriteOnly(...)` during create and when the version trigger changes during update, and preserve the configured version trigger in state during read to avoid a permanent diff.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - `hashicorp/terraform-provider-azurerm/contributing/topics/schema-design-considerations.md` under `Validation` covers passwords. HashiCorp distinguishes [sensitive display](https://developer.hashicorp.com/terraform/plugin/best-practices/sensitive-state#using-sensitive-flag-functionality) from [omitting values](https://developer.hashicorp.com/terraform/language/manage-sensitive-data#omit-values-from-state-and-plan-files). The [SDK schema](https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/schema.go#L390) defines the flags separately.
  - Upstream contributor guidance in `hashicorp/terraform-provider-azurerm/contributing/topics/guide-new-write-only-attribute.md` under `Updating the Resource Schema`
  - That guidance uses symmetric `ConflictsWith` relationships between the original sensitive field and its write-only counterpart, symmetric `RequiredWith` relationships between the write-only field and its version trigger, and `validation.IntAtLeast(1)` on the version trigger
  - The same guide uses `pluginsdk.GetWriteOnly(...)` in create and trigger-gated update paths and persists the version trigger during read

### IMPL-SCHEMA-018: Register state upgrades against the schema that wrote the old state
- Rule: When a change needs a state upgrade, preserve the source version's serialization shape in a point-in-time schema, including collection element types and custom set hashes. Do not derive it from a changing live schema or from the current major-version feature flag.
- Rule: For a typed resource, implement `sdk.ResourceWithStateMigration`. In `sdk.StateUpgradeData`, set `SchemaVersion` to the destination and key each `Upgraders` entry by its source version. The upgrade function transforms persisted attributes; it does not set the schema version in the raw attribute map.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - `hashicorp/terraform-provider-azurerm/contributing/topics/guide-state-migrations.md` describes the historical `Schema()`, `UpgradeFunc()`, and typed `StateUpgraders()` registration in the walkthrough.

### IMPL-SCHEMA-019: Preserve current behavior when preparing a next-major breaking change
- Rule: For a schema change intended for the next major release, define the target schema first and restore the currently supported definition under the provider revision's major-release feature flag. Preserve the current CRUD behavior on that branch. Do not silently drop a supported field or change a default in advance of the transition.
- Rule: For a [renamed optional argument with both names available](./api-evolution-patterns.instructions.md#worked-example-rename-an-optional-boolean), make both names `Optional` and `Computed` with reciprocal `ConflictsWith` in current-major mode. Deprecate only the old name. In next-major mode keep only the replacement with its target definition. Use one compatibility block, not inline functions that switch individual schema settings.
- Rule: In typed and untyped implementations, honor either configured name on Create and on supported updates. Distinguish an explicit zero value from omission and from a value carried over in state. Map the same remote setting back to the supported names on Read and import. Gate legacy access, not replacement support. Assess stored-state changes separately under `IMPL-SCHEMA-018`.
- Rule: When removing a resource or data source, deprecate it and gate its registration rather than removing it in a minor release.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - `hashicorp/terraform-provider-azurerm/contributing/topics/guide-breaking-changes.md` distinguishes schema transitions, changes to defaults, and resource removal. Under `Breaking Schema Changes and Deprecations`, the schema comments require both computed flags and both conflicts. The Create example starts with the replacement and checks whether the legacy input was configured.

## PATCH and residual state

### IMPL-PATCH-001: Explicitly disable features in PATCH flows
- Rule: When Azure PATCH behavior preserves omitted values, do not rely on omission to disable a feature.
- Rule: Return complete structures with explicit disabled state where needed to clear residual state reliably.

### IMPL-PATCH-002: Default resource updates to PUT
- Rule: For typed and untyped managed resources, default to GET, require a non-nil model, modify it and PUT the full writable payload. Apply each changed field independently and verify that a requested removal clears its previous value. Distinguish a removal from intentional non-management under `IMPL-SCHEMA-001`. Preserve unchanged and ignored values and omit read-only or write-once fields that the endpoint rejects on update.
- Rule: Use PATCH only if the API offers no PUT or the property can only be set through PATCH because PUT ignores it. Limit a property-specific exception to the properties that need it.
- Rule: In either case, no field updated by PATCH may require clearing unless the request can explicitly send the service's clear value for that field. Verify the serialized payload, including `omitempty` and custom marshaling, against the endpoint's behavior. Distinguish removal from an unrelated change (`IMPL-PATCH-001`).
- Rule: Above each PATCH request, include a comment explaining why PUT cannot be used. This documents an API constraint under `IMPL-CODE-001`; naming the HTTP method alone is not an explanation.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - `hashicorp/terraform-provider-azurerm/contributing/topics/best-practices.md` under `Updates should default to the PUT method` describes the read-modify-write pattern, both exceptions, clearing support and the required comment.

## Error handling

### IMPL-ERR-001: Use provider-standard error wording
- Rule: Error messages should be lowercase, descriptive, and free of contractions.
- Rule: Wrap field names (including `model` and `properties`) and important non-sensitive values in backticks. This includes a numeric value reported for an invalid argument.
- Rule: Use `%+v` when wrapping provider or SDK failures. Keep secrets out of messages, wrapped errors, and structured log fields regardless of schema flags. If an error contains a secret, report the operation and safe failure details without reproducing the value. See [sensitive diagnostics](./security-compliance.instructions.md#sensitive-data-handling).
- Rule: Use `errors.New(...)` for static errors that do not wrap an underlying error and do not require formatting.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - Upstream contributor guidance in `hashicorp/terraform-provider-azurerm/contributing/topics/reference-errors.md` for lowercase wrapped errors, `%+v`, and `errors.New(...)`
  - HashiCorp's [log filtering guidance](https://developer.hashicorp.com/terraform/plugin/log/filtering) treats messages and structured fields separately. Schema sensitivity is not a log filter.
  - `hashicorp/terraform-provider-azurerm/contributing/topics/guide-new-resource.md` explicitly names arguments, `model` and `properties`. The [provider's numeric diagnostic](https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/postgres/resources/postgresql_flexible_server/resource.go#L271) illustrates the value convention, not a general size limit.

### IMPL-ERR-002: Do not wrap comprehensive ID parser errors with redundant context
- Rule: When a resource ID parser or validator already returns a comprehensive, user-facing error message, prefer returning that error directly instead of wrapping it with extra `parsing`, `flattening`, or field-name context.
- Rule: Add wrapping context only when it contributes materially new information that the parser error does not already provide.
- **Provenance**: Inferred maintainer convention.
- **Evidence**:
  - Maintainer review guidance in `hashicorp/terraform-provider-azurerm` PR `#31957` comment `discussion_r3137015087`: `since the id parser gives us a comprehensive error message, we don't need any other message with this`
  - The suggested maintainer change there replaces a redundant wrapped parser error with `return results, err`

## Testing

### IMPL-TEST-001: Update tests when implementation behavior changes
- Rule: Check existing coverage before adding tests for material changes to schema behavior, resource behavior or API mapping. Apply `TEST-WF-006` and `TEST-PATTERN-005` in the [testing contract](./testing-compliance-contract.instructions.md) before selecting unit or acceptance coverage. Cover the changed provider behavior, not the SDK itself.
- For state upgrades and next-major renames or removals, apply `TEST-PATTERN-013` and `TEST-PATTERN-014` from the [testing contract](./testing-compliance-contract.instructions.md) as applicable.

### IMPL-TEST-002: Select checks for the behavior being changed
- Rule: Apply `TEST-PATTERN-001` and `TEST-PATTERN-002` in the [testing contract](./testing-compliance-contract.instructions.md) to distinguish Azure existence, managed-resource import verification and expected-value assertions.

### IMPL-TEST-003: Provider feature-flagged CRUD branch coverage
- Rule: When implementation changes modify behavior behind a provider-level features block setting and that setting changes create, update, delete, import, overwrite, or destroy semantics, evaluate whether targeted coverage is needed for the changed non-default branch.
- Rule: When that branch is testable with existing harness patterns, add the smallest focused test that proves the non-default behavior instead of relying only on the default lifecycle matrix.
- **Provenance**: Local safeguard.
- **Evidence**:
  - Feature-gated CRUD branches can leave default-path acceptance tests green while the non-default behavior remains unproven.
  - The provider acceptance harness already includes client callback patterns suitable for preparing pre-existing remote state when needed.

## Code clarity

### IMPL-CODE-001: Avoid unnecessary comments
- Rule: Prefer self-documenting code.
- Rule: Preserve required explanations, including the unit-test rationale under `TEST-WF-006` and the PATCH justification under `IMPL-PATCH-002`. For discretionary comments, limit them to non-obvious Azure quirks, SDK workarounds or limitations, irreducibly complex business logic or non-obvious state management.
- Rule: Do not add comments for variable assignments, struct initialization, standard Terraform or Go patterns, self-explanatory function calls, obvious field mappings, or routine error-handling and nil-check flow.
- Rule: For discretionary comments, prefer improving naming, extraction or structure first and comment only on the context that remains unclear.

### IMPL-CODE-002: Avoid redundant lifecycle/provider logging by default
- Rule: Do not add generic resource lifecycle logging such as `Import check for %s`, `Creating %s`, `Reading %s`, `Updating %s`, or `Deleting %s` when those messages only duplicate Terraform core or provider-native logging.
- Rule: Add provider-side logging only when it contributes unique diagnostic value that is not already present in the existing Terraform/provider log stream.
- Rule: If broad, consistent lifecycle logging is desired, prefer solving that at the shared SDK or framework layer rather than adding ad hoc per-resource log lines.
- Rule: This does not prohibit targeted not-found or removing-from-state diagnostics when they are part of established provider behavior and add distinct debugging value.
- **Provenance**: Inferred maintainer convention.
- **Evidence**:
  - Maintainer review feedback in `hashicorp/terraform-provider-azurerm` PR `#32194` comment `discussion_r3256881651` says generic lifecycle logging is redundant with Terraform core native logging and should be removed
  - Maintainer PR `hashicorp/terraform-provider-azurerm#32423` (`provider: remove antiquated lifecycle logging patterns`) states lifecycle logging was inconsistent, implemented only by a minority of resources, and should likely live in the SDK if desired consistently
  - Maintainer follow-up discussion in PR `#32423` keeps the standardized not-found/removing-from-state diagnostic as the narrow acceptable exception

### IMPL-CODE-003: Use the provider revision's Go copyright policy
- Rule: For Go files matched by `header.paths` and not excluded by `header.paths-ignore` in the provider checkout's `.licenserc.yaml`, use `header.license.content` when creating a file or adding a missing header. Prefix each line with `// ` and use the configured year, not the current calendar year.
- Rule: Assess an existing header against `header.license.pattern`, not by comparing it literally with `content`. Do not flag or rewrite a header solely for a different year if the pattern accepts it.
- Reviewer behavior: If the provider revision predates `.licenserc.yaml`, use that revision's copyright tooling and guidance. Do not borrow another revision's template or infer a required year without evidence.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - `https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/best-practices.md` directs contributors to add missing headers and retain the year on existing headers.
  - `https://github.com/hashicorp/terraform-provider-azurerm/blob/main/.licenserc.yaml` distinguishes the template used for missing headers from the pattern accepted by the provider's copyright check.

<!-- IMPLEMENTATION-CONTRACT-EOF -->
