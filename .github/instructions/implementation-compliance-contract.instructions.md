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
2. Existing implementation patterns under `internal/**`, especially sibling resources and data sources in the same service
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
- Rule: When working in a service area, use the closest same-service resource or data source as the primary pattern source for schema shape, CRUD structure, flatten/expand patterns, and timeouts.
- Rule: Do not introduce a new pattern when an existing service-local pattern already covers the problem acceptably.

## Workflow

### IMPL-WF-001: Prefer typed implementations for new work
- Rule: Default to the typed `internal/sdk` implementation for new ordinary resources and data sources. For a new managed resource, select its package under `IMPL-WF-001B` before using a sibling as a template. Typed describes the SDK, not the layout.
- Rule: Use untyped patterns primarily for maintenance of existing untyped implementations unless there is a strong evidence-backed reason to do otherwise.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - Upstream contributor guidance in `hashicorp/terraform-provider-azurerm/contributing/topics/best-practices.md` under `Typed vs. Untyped Resources`
  - Upstream contributor guidance there says new Data Sources and Resources should be added as typed implementations

### IMPL-WF-001A: Identify the implementation model before suggesting code
- Rule: Before suggesting implementation code under `internal/**`, identify whether the target is an untyped Plugin SDK resource or data source, a typed `internal/sdk` resource or data source, or a framework-specialized surface.
- Rule: Treat framework-specialized surfaces as a separate model from ordinary typed resources. In this repository, that includes list resources, ephemeral resources, and provider-defined functions.
- Rule: Do not suggest ordinary typed CRUD/resource templates for framework-specialized surfaces.
- Rule: Do not suggest new untyped resource or data source implementations merely because the service package also contains older untyped resources.
- Rule: When the task is maintenance of an existing file, match the model already used by that file unless the task is an explicit migration.
- Rule: When the task is a migration away from `pluginsdk.Retry()`, `pluginsdk.StateChangeConf`, or `WaitForStateContext()`, consult the `custom-poller-migration` skill rather than inventing an ad hoc polling model.
- **Provenance**: Published upstream standard.
- **Evidence**:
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

### IMPL-WF-002: New resources must include resource identity and list-resource planning
- Rule: For new resources, plan and implement Resource Identity support as a prerequisite for the list resource.
- Rule: For new resources, plan and implement a corresponding list resource by default.
- Rule: If a new resource genuinely cannot support listing because no list API exists or the upstream provider workflow allows an exception, do not silently omit the list resource; explain the reason and use the maintainer-reviewed exception path instead.
- Rule: Treat the upstream `allow-without-list` and `list-not-supported` labels as exception handling, not as the default workflow.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - Upstream contributor guidance in `hashicorp/terraform-provider-azurerm/contributing/topics/guide-new-resource.md` Step 5 and Step 6 says Resource Identity and List Resource implementations are mandatory for all new resources
  - Upstream contributor guidance there says pull requests adding new resources without these will not pass CI checks unless a maintainer applies the `allow-without-list` or `list-not-supported` label
  - Upstream contributor guidance in `hashicorp/terraform-provider-azurerm/contributing/topics/guide-list-resource.md` says list resource implementations are mandatory for all new resources and are verified by the `enforce-list-resources` CI check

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
- Rule: Implement provider ephemeral resources under the owning service package as `*_ephemeral.go` using the `sdk.EphemeralResource` pattern.
- Rule: Ephemeral resources should use `Metadata`, `Configure`, `Schema`, and `Open` rather than CRUD lifecycle methods.
- Rule: Register new ephemeral resources through the service `Registration.EphemeralResources()` hook.
- Rule: Treat `website/docs/ephemeral-resources/` docs and `*_ephemeral_test.go` coverage as the required companions for a new ephemeral resource.
- **Provenance**: Inferred maintainer convention.
- **Evidence**:
  - Upstream provider implementation in `hashicorp/terraform-provider-azurerm/internal/sdk/ephemeral_resource.go`
  - Upstream provider implementation in `hashicorp/terraform-provider-azurerm/internal/services/keyvault/key_vault_secret_ephemeral.go`
  - Upstream provider implementation in `hashicorp/terraform-provider-azurerm/internal/services/keyvault/registration.go`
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

## Schema and mapping

### IMPL-SCHEMA-001: Schema requirements must match real behavior
- Rule: `Required`, `Optional`, `Computed`, and validation behavior must reflect real API requirements and established provider conventions.
- Rule: Do not make a field required, optional, or validated more strictly without evidence.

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
- Rule: Treat generic validators such as `validation.StringIsNotEmpty` and `validation.IntAtLeast(...)` as fallback choices only when stronger evidence-backed validation cannot be determined.
- Rule: When evidence establishes real enums, ranges, naming constraints, ID formats, URI formats, or other concrete limits, encode that real validation instead of stopping at non-empty or minimum-only checks.
- Rule: Numeric arguments should define a real valid range when one is known, and string arguments should use pattern, enum, length, ID, or format validation when that behavior is knowable.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - Upstream contributor guidance in `hashicorp/terraform-provider-azurerm/contributing/topics/schema-design-considerations.md` under `Validation` says string arguments must be validated, `StringNotEmpty` is only a minimum, and validation should ideally be more strict
  - Upstream contributor guidance there also says numeric arguments should specify a valid range
  - Upstream contributor guidance in `hashicorp/terraform-provider-azurerm/contributing/topics/guide-new-fields-to-resource.md` says `validation.StringIsNotEmpty` is the minimum only when a stronger validation pattern cannot be determined

### IMPL-SCHEMA-004: Prefer SDK PossibleValues helpers for enum validation unless the real accepted subset is narrower
- Rule: When the SDK package exposes a `PossibleValuesFor...` helper that matches the real accepted enum values for the field, prefer that helper inside `validation.StringInSlice(...)` instead of hardcoding the values manually.
- Rule: If the SDK helper returns values that are broader than what the specific resource, API path, or service behavior actually accepts, define the narrowed validation set from evidence instead of blindly using the full SDK helper output.
- Rule: Do not mix enum values from unrelated services or discriminator types into a field's validation list simply because they appear in the same SDK or provider tree.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - Upstream contributor guidance in `hashicorp/terraform-provider-azurerm/contributing/topics/schema-design-considerations.md` under `Validation` says validation should use the real constraints of the argument rather than weaker or looser checks
  - Upstream contributor guidance in `hashicorp/terraform-provider-azurerm/contributing/topics/guide-new-fields-to-resource.md` says appropriate validation should be added for new properties and stronger patterns should be used when they can be determined

### IMPL-SCHEMA-005: Prefer inline composition; extract only genuinely complex bespoke validation
- Rule: Reuse and compose established validators such as `commonids.Validate...`, `validation.StringInSlice(...)`, `validation.All(...)`, `validation.Any(...)`, and other shared helpers directly in the schema when they collectively express the field constraint.
- Rule: Prefer inline helper composition even when it uses nested combinators. Do not create a custom wrapper function, a service-local `validate/` file, or a wrapper-only unit test merely to move an understandable composition away from the schema.
- Rule: Move validation into the same service's `validate/` folder only when the constraint requires genuinely complex bespoke logic that cannot remain clear through composition of established helpers, for example substantial custom control flow, loops, or multi-stage checks.
- Rule: Name genuinely complex validator files for the validated subject where practical, for example `validate/{{VALIDATOR_SUBJECT}}.go`, and add the matching unit test file such as `validate/{{VALIDATOR_SUBJECT}}_test.go`.
- Rule: Do not leave genuinely complex bespoke validation in a long anonymous inline `ValidateFunc` closure. Conversely, do not treat nested helper composition as bespoke logic solely because it spans several lines.
- Rule: Existing legacy validator placement or legacy inline validation outside the changed scope is not, by itself, a migration issue that requires churn-only refactoring.
- **Provenance**: Inferred maintainer convention.
- **Evidence**:
  - Accepted maintainer review precedent in `https://github.com/hashicorp/terraform-provider-azurerm/pull/33023#discussion_r3779746650` requested replacing a custom validator and its unit test with inline `validation.All(...)` and `validation.Any(...)` composition
  - Merged upstream implementation in `https://github.com/hashicorp/terraform-provider-azurerm/commit/e4dbe7e66af3ea58f7919b77c3d13b9da924ea97` applies that inline composition after maintainer approval
  - Current workspace regression fixtures retain service-local validator files with matching unit tests for genuinely complex bespoke logic while protecting readable inline helper composition

### IMPL-SCHEMA-006: Normalize resource IDs before setting them into state
- Rule: Always parse resource IDs through their typed parser before persisting them into Terraform state when the value came from API output or other external input that may vary in static-segment casing.
- Rule: This applies to full resource IDs, scoped IDs where the scope must be parsed separately, and IDs returned as nested properties in API responses.
- Rule: Read, import, refresh, and migration paths must treat resource IDs case-insensitively by parsing them through the corresponding typed parser instead of relying on raw string equality against Azure-returned IDs.
- Rule: Use the corresponding typed parser from `hashicorp/go-azure-sdk` or `commonids`, then persist the normalized `.ID()` value rather than the raw string from the API response.
- Rule: When the provider constructs or rewrites a resource ID for state or outbound provider-managed usage, emit the parser or provider canonical `.ID()` form instead of preserving arbitrary casing from external input.
- Rule: Do not set raw API-returned resource ID strings into state when a typed parser exists for that ID shape.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - Upstream contributor guidance in `hashicorp/terraform-provider-azurerm/contributing/topics/guide-resource-ids.md` says Azure APIs can return resource IDs with inconsistent casing on static segments and that IDs should be parsed through their typed parser before setting into state to prevent phantom diffs
  - The same upstream guidance explicitly calls out both scoped resource IDs and IDs returned as properties in API responses as in-scope for this normalization rule

### IMPL-SCHEMA-007: Preview fields should not be surfaced until they are GA
- Rule: Do not expose preview-only Azure fields in provider schema until they reach General Availability unless there is explicit, evidence-backed approval to do otherwise.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - Upstream contributor guidance in `hashicorp/terraform-provider-azurerm/contributing/topics/schema-design-considerations.md` under `Preview Fields`
  - That guidance says preview fields should not be supported until they reach GA status

### IMPL-SCHEMA-008: Represent Azure `None`-style defaults as omission/null in schema design
- Rule: When the Azure API uses `None`, `Off`, or `Default` to express the default state, design the Terraform schema so omission/null expresses that default and convert during expand/flatten.
- Rule: Do not require practitioners to configure `None`-style values explicitly when omission already expresses the default behavior.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - Upstream contributor guidance in `hashicorp/terraform-provider-azurerm/contributing/topics/schema-design-considerations.md` under `The None value or similar`
  - That guidance says omission should map to the API default rather than exposing `None`, `Off`, or `Default` directly

### IMPL-SCHEMA-009: Array schema should use `MinItems` and `MaxItems` when API constraints are known
- Rule: When API constraints define list cardinality, set `MinItems` and `MaxItems` in the Terraform schema instead of leaving cardinality implicit.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - Upstream contributor guidance in `hashicorp/terraform-provider-azurerm/contributing/topics/schema-design-considerations.md` under `Array fields with MinItems and MaxItems`
  - That guidance says array fields should use `MinItems` and `MaxItems` to provide clear validation feedback

### IMPL-SCHEMA-010: Optional `TypeList` blocks with no required nested fields need explicit non-empty validation
- Rule: When a `pluginsdk.TypeList` block has no required nested fields, add conditional validation such as `AtLeastOneOf` or `ExactlyOneOf` so the block cannot be empty.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - Upstream contributor guidance in `hashicorp/terraform-provider-azurerm/contributing/topics/schema-design-considerations.md` under `Validation for TypeList fields with no Required fields`
  - That guidance shows `AtLeastOneOf`-style validation as the pattern for optional list blocks that would otherwise accept empty configuration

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
- Rule: When validation depends on what the user configured, read `metadata.ResourceDiff.GetRawConfig()` in typed `CustomizeDiff`, or `diff.GetRawConfig()` on the untyped callback's `*pluginsdk.ResourceDiff`. Check the attribute, not just the root object. Do not substitute CRUD `ResourceData`/`Decode()` or the experimental `ResourceMetaData.GetRawConfig()` wrapper for the plan diff.
- Rule: Distinguish null (no configured value), unknown (the expression has not resolved), and a known value such as `false`, `0`, or `""`. For value-dependent checks, defer the affected check when an operand is unknown. A required argument can be unknown; an optional argument does not automatically require a raw-config read.
- Rule: Before inspecting a raw `cty.Value` object's attributes, a collection's length or elements, or a nested element's shape, check the value being traversed is known and non-null. A known collection can contain an unknown or null element. Do not infer removal or request replacement from an unknown value.
- Rule: Direct `diff.Get(...)` or typed `metadata.DecodeDiff(...)` is appropriate when no configured-versus-planned or unknown-versus-zero distinction is needed.
- Rule: Do not use `pointer.FromEnum(...)` or `pointer.ToEnum[...]` with `diff.Get(...)`, `GetRawConfig()`, decoded schema maps, or other Terraform values inside `CustomizeDiff`; reserve those helpers for the SDK or API enum-pointer boundary.
- **Provenance**: Local safeguard.
- **Evidence**:
  - Upstream contributor guidance in `hashicorp/terraform-provider-azurerm/contributing/topics/best-practices.md` under `Consider the use of GetRawConfig() in CustomizeDiff to handle known-after-apply values` establishes `GetRawConfig()` as the baseline pattern when `d.Get()` or decoded values would make unknowns look unset
  - `internal/sdk/resource_decode.go` separates `DecodeDiff()` from CRUD `Decode()`; the restriction in `internal/sdk/raw_config.go` is on the metadata convenience wrappers, not the documented `ResourceDiff.GetRawConfig()` path.
  - Raw `cty.Value` traversal without `IsKnown()` can panic when `LengthInt()`, `AsValueSlice()`, or similar shape-inspection methods are called on unknown values

### IMPL-SCHEMA-014: Prefer marketed or portal terminology over raw API names when that improves the Terraform UX
- Rule: When the Azure Portal or other primary user-facing Azure surface uses a materially clearer name than the REST API property, prefer that marketed or portal terminology in Terraform schema naming unless there is evidence that another surface is the better user anchor.
- Rule: Do not copy awkward REST property names into public schema purely for one-to-one fidelity when a more recognizable Azure-facing name better matches user expectations.
- **Provenance**: Published upstream standard.
- **Evidence**:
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
- Rule: Add a write-only attribute only for a sensitive user-supplied scalar property that is not `ForceNew`, not `Computed`, not a block, map, or unsupported nested collection, and not part of a data source or provider schema.
- Rule: When `<name>_wo` supplements an existing sensitive `<name>` field, set `ConflictsWith: []string{"<name>_wo"}` on `<name>` and `ConflictsWith: []string{"<name>"}` on `<name>_wo` so the two value sources cannot be configured together.
- Rule: Pair `<name>_wo` with an optional integer `<name>_wo_version` trigger. Set `RequiredWith: []string{"<name>_wo_version"}` on `<name>_wo` and `RequiredWith: []string{"<name>_wo"}` on `<name>_wo_version` so either field requires the other.
- Rule: Set `ValidateFunc: validation.IntAtLeast(1)` on `<name>_wo_version`; Plugin SDK v2 persists an omitted optional integer as `0`, so allowing users to configure `0` prevents reliable change tracking.
- Rule: Retrieve the write-only value with `pluginsdk.GetWriteOnly(...)` during create and when the version trigger changes during update, and preserve the configured version trigger in state during read to avoid a permanent diff.
- **Provenance**: Published upstream standard.
- **Evidence**:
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
- Rule: When removing a resource or data source, deprecate it and gate its registration rather than removing it in a minor release.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - `hashicorp/terraform-provider-azurerm/contributing/topics/guide-breaking-changes.md` distinguishes next-major schema transitions, changes to defaults, and removal of resources or data sources.

## PATCH and residual state

### IMPL-PATCH-001: Explicitly disable features in PATCH flows
- Rule: When Azure PATCH behavior preserves omitted values, do not rely on omission to disable a feature.
- Rule: Return complete structures with explicit disabled state where needed to clear residual state reliably.

### IMPL-PATCH-002: Default resource updates to PUT
- Rule: For typed and untyped managed resources, default to GET, require a non-nil model, modify it and PUT the full writable payload. Apply each changed field independently and verify that removing an optional field clears its previous value. Preserve unchanged and ignored values and omit read-only or write-once fields that the endpoint rejects on update.
- Rule: Use PATCH only if the API offers no PUT or the property can only be set through PATCH because PUT ignores it. Limit a property-specific exception to the properties that need it.
- Rule: In either case, no field updated by PATCH may require clearing unless the request can explicitly send the service's clear value for that field. Verify the serialized payload, including `omitempty` and custom marshaling, against the endpoint's behavior. Distinguish removal from an unrelated change (`IMPL-PATCH-001`).
- Rule: Above each PATCH request, include a comment explaining why PUT cannot be used. This documents an API constraint under `IMPL-CODE-001`; naming the HTTP method alone is not an explanation.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - `hashicorp/terraform-provider-azurerm/contributing/topics/best-practices.md` under `Updates should default to the PUT method` describes the read-modify-write pattern, both exceptions, clearing support and the required comment.

## Error handling

### IMPL-ERR-001: Use provider-standard error wording
- Rule: Error messages should be lowercase, descriptive, and free of contractions.
- Rule: Wrap field names and important user-visible values in backticks.
- Rule: Use `%+v` for underlying errors when wrapping provider or SDK failures.
- Rule: Use `errors.New(...)` for static errors that do not wrap an underlying error and do not require formatting.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - Upstream contributor guidance in `hashicorp/terraform-provider-azurerm/contributing/topics/reference-errors.md` for lowercase wrapped errors, `%+v`, and `errors.New(...)`
  - Upstream contributor guidance in `hashicorp/terraform-provider-azurerm/contributing/topics/guide-new-resource.md` requiring argument names in error messages to be wrapped in backticks

### IMPL-ERR-002: Do not wrap comprehensive ID parser errors with redundant context
- Rule: When a resource ID parser or validator already returns a comprehensive, user-facing error message, prefer returning that error directly instead of wrapping it with extra `parsing`, `flattening`, or field-name context.
- Rule: Add wrapping context only when it contributes materially new information that the parser error does not already provide.
- **Provenance**: Inferred maintainer convention.
- **Evidence**:
  - Maintainer review guidance in `hashicorp/terraform-provider-azurerm` PR `#31957` comment `discussion_r3137015087`: `since the id parser gives us a comprehensive error message, we don't need any other message with this`
  - The suggested maintainer change there replaces a redundant wrapped parser error with `return results, err`

## Testing

### IMPL-TEST-001: Update tests when implementation behavior changes
- Rule: Add or adjust tests when schema behavior, resource behavior, or API mapping changes materially.
- Rule: Do not leave implementation changes untested when existing test patterns can cover them.
- For state upgrades and next-major renames or removals, apply `TEST-PATTERN-013` and `TEST-PATTERN-014` from the [testing contract](./testing-compliance-contract.instructions.md) as applicable.

### IMPL-TEST-002: Prefer ImportStep plus existence checks when appropriate
- Rule: In acceptance tests, prefer `ImportStep()` for validation and `ExistsInAzure` for existence checks when that pattern fits the resource or data source.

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
- Rule: Add comments only when documenting non-obvious Azure quirks, Azure SDK workarounds or limitations, complex business logic that still cannot be made self-explanatory after refactoring, or non-obvious state-management patterns.
- Rule: Do not add comments for variable assignments, struct initialization, standard Terraform or Go patterns, self-explanatory function calls, obvious field mappings, or routine error-handling and nil-check flow.
- Rule: When a comment is added, prefer improving naming, extraction, or structure first and use the comment only for the irreducible context that remains.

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
