# Implementation Compliance Contract

This file is the single source of truth for Go implementation compliance and the shared file header check in this repository.

## Consumers

Implementation consumers MUST follow this contract:

- Consumer: `.github/skills/resource-implementation/SKILL.md`
  - Role: Implementer
  - Requires EOF Load: yes
  - Goal: implement or modify Terraform AzureRM provider resources and data sources under `internal/**` while applying `IMPL-*` rules.

- Consumer: `.github/skills/resource-migration/SKILL.md`
  - Role: Managed resource migration executor applying shared implementation rules
  - Requires EOF Load: yes

- Consumer: `.github/skills/custom-poller-migration/SKILL.md`
  - Role: Poller migration specialist
  - Requires EOF Load: yes

- Consumer: `.github/skills/aztf-code-review-local-changes/SKILL.md`
  - Role: Implementation auditor under [REVIEW-SCOPE-005]
  - Requires EOF Load: yes
- Consumer: `.github/skills/aztf-code-review-committed-changes/SKILL.md`
  - Role: Implementation auditor under [REVIEW-SCOPE-005]
  - Requires EOF Load: yes

- Consumer: `.github/instructions/ai-skill-routing-resource-implementation.instructions.md`
  - Role: Router
  - Requires EOF Load: no
  - Goal: apply this contract to Go edits under `internal/**` through the active migration executor or, for ordinary implementation, [`resource-implementation`](../skills/resource-implementation/SKILL.md).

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

- `.github/companions/implementation/implementation-guide.md`
- `.github/companions/implementation/migration-guide.md`
- `.github/companions/implementation/api-evolution-patterns.md`
- `.github/companions/implementation/azure-patterns.md`
- `.github/companions/implementation/schema-patterns.md`
- `.github/companions/implementation/error-patterns.md`
- `.github/companions/implementation/provider-guidelines.md`
- `.github/companions/implementation/code-clarity-enforcement.md`
- `.github/companions/implementation/troubleshooting-decision-trees.md`
- `.github/companions/implementation/performance-optimization.md`
- `.github/companions/implementation/security-compliance.md`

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
- `CODE` = code clarity, comment discipline, and file headers

## Evidence hierarchy

When an implementation claim affects API shape, schema mapping, validation, or severity, use this evidence order:

1. Current workspace contributor guidance and this contract
2. Existing implementation patterns under `internal/**` that apply to the target under [IMPL-EVID-002]
3. Generated or vendored SDK/client models used by the provider
4. Target-provider contributor guidance when present
5. Azure service documentation for semantics only, not for inventing provider-only requirements

If evidence is missing for a behavior-changing claim, do not guess.

---

# Contract Rules

## Evidence and verification

<a name="impl-evid-001"></a>

### IMPL-EVID-001: Do not guess API model structure
- Rule: Do not guess field types, required properties, enum values, or nested shapes when mapping provider schema to Azure SDK/client models.
- Rule: Verify those details from provider code, generated clients, SDK models, or other evidence in the hierarchy above before implementing them.

<a name="impl-evid-002"></a>

### IMPL-EVID-002: Use nearby implementations before inventing new patterns
- Rule: For authoring and review, identify the applicable rule and required behavior first. Look for a compatible same-service implementation before inventing a pattern. Examples show how to meet a requirement; neither proximity nor frequency establishes a requirement or overrides one.
- Rule: Verify the assumptions that matter to the target operation against its registration, callers, client and API version as applicable. Reuse the pattern where constraints match. A different name does not justify different behavior, and equivalent behavior need not use identical code.
- Rule: Apply an exception only within the owning rule's scope. Identify the verified constraint, why the default cannot work and the alternative that satisfies the requirement. Change only the affected behavior. If the evidence is insufficient, state what is unknown rather than copying an assumption or inventing an exception. A difference from an example alone is not a review finding.
- **Provenance**: Local safeguard.
- **Evidence**:
  - [`schema-design-considerations.md`][schema-design-considerations] recommends looking for validators on similar resources. The target's accepted inputs determine whether the validator fits ([IMPL-SCHEMA-004]).
  - [`best-practices.md`][best-practices] bases a PATCH exception on what the API supports ([IMPL-PATCH-002]), not on a sibling's choice of method.

<a name="impl-evid-003"></a>

### IMPL-EVID-003: Establish what ran before diagnosing a provider failure
- Rule: Before attributing observed behavior to a source change, identify the execution path, provider build, affected operation and failing phase. For a [local CLI reproduction][troubleshoot-provider], distinguish building, installing, selecting and actually starting the provider. A successful build, lock entry or version display alone does not identify the running binary.
- Rule: Compare the configured client, environment, identity, scope and operation where relevant ([IMPL-WF-006A]). A separate client succeeding does not prove the provider took the same path. Separate the observed failure from suspected causes. When evidence is insufficient, state what is unknown and the smallest safe check that distinguishes the alternatives. Do not change defaults, permissions or retry policy on a symptom alone.
- Rule: Use only necessary, non-sensitive evidence ([IMPL-ERR-001], [IMPL-CODE-002]). A troubleshooting example does not authorize running tests, changing state or making requests. Static review does not require a live reproduction.
- **Provenance**: Local safeguard.
- **Evidence**:
  - [`building-the-provider.md`][building-the-provider] separates compilation from the CLI override. [`debugging-the-provider.md`][debugging-the-provider] illustrates logging and debugger use. Terraform documents [development overrides][development-overrides] separately from installation.

## Workflow

<a name="impl-wf-001"></a>

### IMPL-WF-001: Require the AzureRM Typed SDK for new ordinary resources and data sources
- Rule: Implement every new ordinary managed resource as `sdk.Resource` and every new ordinary data source as `sdk.DataSource` using AzureRM's `internal/sdk`. An existing untyped sibling or same-name counterpart is not an exception.
- Rule: Identify the Terraform kind and whether it is new under [IMPL-WF-001A]. Check package layout independently under [IMPL-WF-001B]. A per-resource package does not establish Typed SDK use, and a typed receiver does not establish correct placement.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`best-practices.md`][best-practices] under `Typed vs. Untyped Resources` asks for all new resources and data sources to use the Typed SDK and allows enhancements to existing untyped implementations without conversion.

<a name="impl-wf-001a"></a>

### IMPL-WF-001A: Identify the implementation model before suggesting code
- Rule: Resolve each Terraform surface separately. Follow its actual service or provider registration through any factory to the declaring package, receiver and interface. A filename, shared Terraform name, empty registration hook or `sdk.ResourceFunc` alone does not identify a surface. For unregistered work, use the requested kind and implementation evidence and check registration separately.
- Rule: For ordinary typed implementations, `sdk.DataSource` requires Read; `sdk.Resource` requires Create, Read and Delete, with Update supplied by `sdk.ResourceWithUpdate`. Apply managed-resource import, identity and list obligations only to managed resources.
- Rule: For a new typed managed implementation that needs [Update support][impl-update-support] under [IMPL-SCHEMA-020], explicitly assert `sdk.ResourceWithUpdate` on the concrete type registered by `Resources()`. This catches a missing method at compile time. The wrapper tests the registered value, not the declaration. Do not retrofit an assertion during maintenance of a working implementation.
- Rule: Use the checkout's specialized interfaces for list resources (`List`), ephemeral resources (`Open`), Actions (`Actions()` factory and `Invoke`) and provider-defined functions (`Run`), not managed CRUD. A framework list wrapper does not establish the parent's SDK.
- Rule: Apply [IMPL-WF-001B] before maintenance. Preserve the registered SDK for each supported target. A layout-only move keeps the SDK, including an untyped implementation. For new ordinary surfaces apply [IMPL-WF-001] independently of placement.
- Rule: When the task is a migration away from `pluginsdk.Retry()`, `pluginsdk.StateChangeConf`, or `WaitForStateContext()`, consult the [`custom-poller-migration`](../skills/custom-poller-migration/SKILL.md) skill rather than inventing an ad hoc polling model.
- **Provenance**: Local safeguard.
- **Evidence**:
  - The [typed interfaces][typed-interfaces] and [framework registration hooks][framework-hooks] distinguish surfaces. The [service registration][action-registration] returns a factory for an [Action implementing Invoke][action-invoke].
  - Compare the [explicit assertion][update-assertion] with a [base interface assertion][update-base] and a [working Update method][update-method] on the [registered value][update-registration]. Both satisfy the [wrapper's type assertion][read-after-update]. The explicit declaration for new code is a toolkit safeguard.
  - Upstream contributor guidance in [`best-practices.md`][best-practices] under `Typed vs. Untyped Resources`
  - Upstream contributor guidance in [`guide-list-resource.md`][guide-list-resource] says list resources use the framework list-resource pattern rather than the ordinary managed resource pattern
  - Upstream contributor guidance in [`guide-new-resource.md`][guide-new-resource] says `pluginsdk.StateChangeConf` has been deprecated in favor of custom pollers for the relevant LRO scenarios

<a name="impl-wf-001b"></a>

### IMPL-WF-001B: Select resource and data source packages independently of the SDK
- Rule: For implementation and review, resolve the Terraform kind and name through the owning service's registration to the implementing Go package and receiver or callback factory. Follow it across files for schema, model, operations, applicable identity, helpers and tests. A filename, typed method or sibling alone does not establish layout.
- Rule: Ordinary work supports packaged typed and untyped implementations, not implementations declared at the service root (flat). Service-root registration is valid wiring. During packaged maintenance keep the package and SDK. Adding a field, method, test or file does not create a new Terraform type.
- Rule: Stop ordinary authoring for a verified flat target. Explain the unsupported layout, continue supported targets and disclose exclusions. Never start a migration implicitly. Only an explicit [`/aztf-migrate`](../skills/aztf-migrate/SKILL.md) request can start managed resource migration. Ordinary authoring and review do not load its procedure or decide eligibility.
- Rule: A newly introduced flat implementation or a managed conversion left flat violates the package requirement regardless of SDK or PR age. Compare both revisions. An unchanged historical layout is evidence, not a new violation. This compatibility boundary is toolkit policy, not a claim about HashiCorp CI.
- Rule: Place a new or migrated managed resource and its tests in `internal/services/{{SERVICE_NAME}}/resources/{{RESOURCE_NAME}}/` and register it from its service. Preserve shared sequential suite ownership under [TEST-WF-008]. For a [packaged SDK conversion][migration-registration], reuse the existing package.
- Rule: Put a new data source in `internal/services/{{SERVICE_NAME}}/resources/{{DATA_SOURCE_NAME}}/data_source.go`. Reuse the matching resource package if present. Otherwise create a [data-source-only package][impl-data-sources] without adding or moving a managed resource. Put acceptance tests alongside it in `data_source_test.go` unless a shared sequential suite owns the cases under [TEST-WF-008].
- Rule: Check the internal layout of new and migrated typed managed resources under [IMPL-WF-001E]. Do not infer compliance from the file count or require an Update file for a resource without Update. If the registration, package or change intent cannot be established, state what evidence is missing rather than treating an example filename as a requirement.
- Rule: For a [flat-to-package move][migration-package-move], compare the old and new registrations and behavior for the same Terraform type. Assess any behavioral change separately from the move. A package move alone is neither an SDK conversion nor a reason to require a state upgrader.
- **Provenance**: Local safeguard.
- **Evidence**:
  - Upstream [`high-level-overview.md`][high-level-overview] allows legacy service-root files but prescribes per-resource packages for new work and refactored services. The toolkit treats replacing a managed resource's untyped factory with a Typed SDK implementation as a refactor, not maintenance.
  - Upstream [`guide-new-resource.md`][guide-new-resource] scaffolds a new resource in its own package, starts in `resource.go`, and splits files as it grows.
  - Upstream [`guide-new-data-source.md`][guide-new-data-source] shows both package choices in Step 4 and colocated acceptance tests in Step 6.

<a name="impl-wf-001c"></a>

### IMPL-WF-001C: Select typed lifecycle and lookup inputs and share equivalent mappings
- Rule: For a new ordinary typed managed resource or data source, or an explicit conversion to `sdk.Resource` or `sdk.DataSource`, return a pointer to a `tfschema`-tagged model from `ModelObject()`. Decode ordinary inputs with `metadata.Decode(&model)` and use the decoded values in managed [Create][impl-create-inputs] and supported [Update][impl-update-inputs], or in [data source Read][impl-data-source-inputs]. Return a decode failure immediately under [IMPL-ERR-001]. Reuse an effective shared decoder. A tagged model can cover just the common fields or the inputs needed for that operation.
- Rule: For new or converted typed data sources, decode before the first operation that depends on the arguments, including local selection or filtering. An independent request can run first. With no configurable inputs, skip decoding.
- Rule: For every affected typed data source, check the active model tags against its own schema. Trace arguments, including defaults and meaningful zero values, to their actual use and each promised result to its final state writer. Do not add or request fields solely because a managed resource or Azure API exposes them. Distinguish an omitted optional input with no default from an ignored selector. An output need not be decoded, but write its value when available and applicable. Neither successful decoding nor a field missing from one partial model settles the mapping.
- Rule: For Update on those resources, take ordinary new values from the plan decoded on the active Update path, not a previous Create or Read. Determine which changes to apply and which remote values to preserve under [IMPL-PATCH-002].
- Rule: For [typed Delete inputs][impl-delete-inputs], use the parsed persisted ID alone when sufficient ([IMPL-SCHEMA-006B]). When additional ordinary saved fields are needed, decode them with `metadata.Decode(&state)` and stop on error. Use the instance being destroyed, never replacement inputs or an assumed destroy configuration. Obtain required current Azure facts from the authoritative lookup, not a saved snapshot ([IMPL-WF-008]).
- Rule: Use direct Plugin SDK access only for the specific input that needs it, such as a scope key selected by the caller, `GetChange` for an old/new comparison, a raw block required by an existing expander or a write-only value under [IMPL-SCHEMA-017]. Do not require a model conversion for routine maintenance or a layout-only move.
- Rule: Match each [expand and flatten mapping][impl-mapping] to the caller's actual values, the Azure SDK fields, and the final state writer. Distinguish a decoded model field from direct Plugin SDK `ResourceData` access, even within a typed resource. Check the resulting request and state for all applicable elements and meaningful zero values, including before and after a migration. A successful conversion alone does not prove parity.
- Rule: When [expanding][impl-collections] or [flattening collections][impl-flatten], establish cardinality, element type and ordering at each level from the schema and supported operation, not the Go slice. Use the first element alone only for a proven singleton after establishing presence. Map every applicable element, keeping each block's children together. Map primitives directly and preserve map keys and their values. Filter only where the operation requires it.
- Rule: In new typed flatteners return an empty typed slice for an absent optional block and one populated element for a present singleton, including meaningful zero values. Accept an equivalent nil slice in existing code when the writer produces the same state. `MaxItems: 1` does not enforce response cardinality. Distinguish confirmed absence from incomplete required data and state-backed values under [IMPL-WF-002G] and [IMPL-WF-002H].
- Rule: Preserve meaningful list order and supported duplicates. Reconstruct a verified canonical order when required; do not sort arbitrarily. For sets, check distinct membership under the effective schema and set function ([IMPL-SCHEMA-009A]), never configuration positions. Compare the serialized request and final state for supported round trips, not just the helper's output length.
- Rule: For [mixed state writes][impl-state-writes], trace each key through direct setters and the active model tags in execution order. Propagate write errors and verify the final value, including when the API stops returning a property.
- Rule: Before adding, changing or moving a transformation, trace its callers and look for an existing implementation. Compare the inputs, defaults, handling of absent and empty values, errors and required request or state output. Reuse one implementation for equivalent behavior. Share only the common part when callers differ; keep lifecycle decisions such as whether to send a reset with the caller. Do not infer equivalence from names or similar code. If the required behavior is unclear, identify the missing evidence before consolidating.
- Rule: Within a resource package, use the same expander for equivalent Create and Update mappings and the same flattener for resource Read and List state. Reuse compatible mappings for data sources without imposing managed-state semantics on lookups. Verify each caller's available data and error handling. Do not assume List or import has saved values, or a summary contains required detail. For callers in different packages, check existing service helpers first. Use a common package both can import without a cycle, not a dependency from a resource on its registering service.
- Rule: When authoring a new split resource or explicitly migrating to the split layout under [IMPL-WF-001B], follow these [helper placement conventions][impl-helpers]: keep single-operation helpers with that operation, use `r_expand.go` and `r_flatten.go` for shared resource-package mappings, keep the typed `CustomizeDiff()` method in `r_schema.go` and put extracted diff helpers in `r_customizediff.go`. Keep simple checks inline and apply [IMPL-SCHEMA-005] to field validators. Do not create empty files or forwarding wrappers.
- Rule: During maintenance, preserve established helper placement and reuse the existing owner rather than copying it or moving unrelated code. Helper filenames are authoring defaults, not merge requirements. Assess helper behavior and risk under [REVIEW-SCOPE-005] separately from the resource declarations under [IMPL-WF-001E].
- **Provenance**: Local safeguard.
- **Evidence**:
  - [`best-practices.md`][best-practices] explains typed decoding. [`guide-new-resource.md`][guide-new-resource] demonstrates it but permits a nil model. Requiring a model and effective decoding for new and converted implementations is a toolkit safeguard. The provider's [shared Create][import-delegated] decodes common fields and reads the caller's scope key separately.
  - [`guide-new-data-source.md`][guide-new-data-source] demonstrates a [decoded lookup target][lookup-inputs]. Another [lookup filters after enumeration][lookup-selection]. Compare a [lookup model][lookup-subset] with the [broader managed schema][lookup-resource]. The [model validator][lookup-validation] checks tags, not whether their keys exist in the schema.
  - The [decoder][read-decode] can populate earlier fields before a later field fails. A [delegated Update][update-delegated] uses a [partial model][update-partial]. Other Updates combine decoded values with [transition checks][update-prerequisite] or a [raw identity expander][update-identity].
  - The [destroy diff][delete-diff] carries prior state separately from configuration and plan. The [decoder][read-decode] skips missing fields without an error. Compare an [ID-only Delete][delete-sync], a [Read mapping][delete-input-read] supplying a [required Delete option][delete-input-option] and [direct access to a saved set][delete-input-set].
  - [`guide-list-resource.md`][guide-list-resource] shares the resource Read flattener with List. The layout guides cited in [IMPL-WF-001B] do not prescribe all helper filenames.
  - The [decoder][model-decoder] and [encoder][model-encoder] convert nested collections. [ResourceMetaData][resource-metadata] also exposes `ResourceData` for operations the model cannot cover.
  - The [typed decoder][model-set] converts a set to a slice in [hash order][plugin-sdk-set-order]. Compare [repeated and singleton blocks][create-collections] in one Create, a [set expander][create-set] and a [primitive list conversion][create-primitives].
  - Compare [nested flatteners][read-collections] and [explicit ordering][read-order]. The [list writer][plugin-sdk-list-write] stores the supplied length. The [set writer][plugin-sdk-set-write] rebuilds membership before writing state.
  - The provider uses both a [dedicated expander file][shared-expander] and a [Create-local declaration][create-expander] [called by Update][update-expander]. A [typed diff method][typed-diff] lives with the schema. `r_customizediff.go` is a toolkit choice, not a published upstream requirement.

<a name="impl-wf-001d"></a>

### IMPL-WF-001D: Verify provider registration for each exposed operation
- Rule: For each added, moved or changed registration, trace the public kind and name through the checkout's [provider and service registrations][impl-registration] to the intended operation under [IMPL-WF-001A]. Check every supported mode affected by the change. Preserve existing entries unless intentionally removed. An interface assertion, factory or service method alone does not expose a type.
- Rule: Check typed and untyped services independently, including generated entries. A service can contribute to both, but the same managed resource key or the same data source key cannot be registered twice in one mode. The two kinds have separate namespaces.
- Rule: For a new or converted ordinary managed resource or data source in an existing service, add the typed receiver to `Resources()` or `DataSources()` respectively. If `SupportedTypedServices()` does not already return the service, complete `sdk.TypedServiceRegistration` on its existing registration and add it to the typed service list. Reuse handwritten or generated membership.
- Rule: For an [SDK or layout migration][migration-registration], preserve each public kind and name exactly once in every mode that supported it. A layout move changes the receiver or factory path, not its collection. An SDK conversion replaces the corresponding untyped map entry with the typed receiver under the same Terraform name. If a submitted change does both, review both effects independently. Preserve supported operations, import, identity and existing List bindings ([IMPL-WF-002E]). Assess intentional behavior changes separately.
- Rule: Keep the service in `SupportedUntypedServices()` while any untyped resource or data source remains in any supported mode. Reconcile both maps with the original registrations first: restore accidentally dropped entries. When the migration converts the last untyped type and both effective maps are empty, remove the service from `SupportedUntypedServices()` without disturbing typed or Framework membership. Explicit empty CI-only registration is not a migration.
- Rule: Check Framework service membership independently for List, ephemeral resources, Actions and any Framework wrappers. Verify the entry returned by the matching hook, not just that the hook exists. Follow provider-defined functions directly through the provider's `Functions()` instead ([IMPL-WF-005]).
- Rule: When a feature or resource needs a new service API, onboard the API in a separate PR first. Complete the typed service registration and configured client wiring ([IMPL-WF-006A]) without exposing the new Terraform functionality. Start the feature PR after onboarding merges. For an existing service API version upgrade, apply [IMPL-WF-006]. Do not require an onboarding PR when the required API is already available.
- Rule: For a new service, supply the service name and website categories. Check the checkout's label interface and mapping separately; do not assume one label per service. If the task is explicitly limited to [empty registration for TeamCity][impl-new-service], leave the operation lists empty. Do not require an API client for registration alone or treat that step as completed API onboarding.
- Rule: Trace [generation inputs and outputs][impl-generation] through the target revision's build targets, directives and generators. Distinguish generated registrations consumed as inputs from files the command writes. Preserve each required directive or its verified replacement. Correct the owning input, never hand-edit generated output. If ownership is uncertain, report what remains unverified rather than guessing a command.
- Rule: During authorized authoring, regenerate when an input changes. Run `make generate` for the inputs it owns. Stop before cleanup if it would overwrite existing work. Verify affected additions, modifications and removals against the starting state, including untracked outputs and rewritten directives. Do not require a diff for correct outputs or stage files automatically. If generation fails or cannot run, report the failure or limitation and outstanding verification; do not claim completion from partial output.
- Rule: Check the effective typed and untyped registrations against each service output, accounting for shared labels, name matching, deduplication and generator exclusions. Even for empty registration, verify the applicable TeamCity package key and display name. Add a test configuration override under that key only when a verified service constraint requires different defaults.
- **Provenance**: Local safeguard.
- **Evidence**:
  - [`guide-new-resource.md`][guide-new-resource] (Step 7) and [`guide-new-data-source.md`][guide-new-data-source] (Step 5) cover adding typed registration to an existing service and registering it with the provider.
  - [`guide-new-service-package.md`][guide-new-service-package] requires service and client registration and generation. Its empty methods are a starting point.
  - [`guide-opening-a-pr.md`][guide-opening-a-pr] recommends separating SDK upgrades from features. The toolkit applies maintainer feedback to first-time API onboarding as well, so the dependency and the Terraform behavior can be reviewed separately.
  - [Empty registration for CI][empty-service-registration] enabled testing before feature work merged. [TeamCity][teamcity-project] iterates the generated services and falls back to defaults. Its [configuration test][teamcity-configuration-test] rejects unknown override keys.
  - The [service lists][service-lists] feed the [Plugin SDK provider][plugin-sdk-provider] and [Framework provider][framework-provider] separately. The [label interfaces][label-interfaces] are optional; the [service generator][service-generator] determines the outputs.
  - The historical [SDK conversion][migration-sdk-example] and subsequent [package move][migration-layout-example] illustrate registration changes. Both predate the [current layout guidance][migration-layout-guidance] under [IMPL-WF-001B]. [`guide-breaking-changes.md`][guide-breaking-changes] illustrates conditional registration. Removing the final empty untyped membership is a toolkit safeguard, not an upstream requirement.
  - The [generation targets][generation-targets] remove selected files before running the client, service and provider directives. [PR CI][generation-check] runs `make gencheck`, which regenerates before comparing tracked changes. The [client generator][client-generator] consumes aggregate fields; [generated typed membership][generation-membership] feeds the service lists.
  - [`guide-resource-identity.md`][guide-resource-identity] explains directive rewrites. For legacy ID directives in [`guide-resource-ids.md`][guide-resource-ids], the [ID generator][generation-ids] also emits validator tests.

<a name="impl-wf-001e"></a>

### IMPL-WF-001E: Place typed managed resource declarations by responsibility
- Rule: On revisions using per-resource packages, require the [split layout][impl-resource-package] for every new typed managed resource, conversion to `sdk.Resource` (including in place) and flat typed resource moving into its own package. Resource size and the original file boundaries do not change the destination.
- Rule: Declare the resource receiver type in `resource.go`. Put `ModelObject()` and all resource-owned Terraform state model types, including nested models, in `r_models.go`. Declare the types after the package clause and any imports, before the first function or method. Trace the returned model and its fields, not a naming suffix. Keep externally shared types with their owner; do not duplicate them.
- Rule: Put `Arguments()` and `Attributes()` in `r_schema.go` and each supported lifecycle method in its corresponding `r_create.go`, `r_read.go`, `r_update.go` or `r_delete.go`. Do not add unsupported operations or change model tags or state behavior to organize files.
- Rule: During ordinary maintenance, preserve the existing layout. Do not require a retrofit for an unrelated edit, a data source or a resource remaining untyped.
- **Provenance**: Local safeguard.
- **Evidence**:
  - The [upstream overview][high-level-overview] allows small models and `ModelObject()` in `resource.go`. The [new resource guide][guide-new-resource] starts there. The toolkit instead keeps the model graph and its accessor together so the state shared by Create and Read is discoverable without inspecting each operation or deciding when a resource is large enough to split.
  - A [single model][model-single] and [nested models][model-nested] both precede `ModelObject()` in the same file in the provider.

<a name="impl-wf-002"></a>

### IMPL-WF-002: Require Resource Identity and a List resource for new managed resources
- Rule: For each new managed resource, implement Resource Identity ([IMPL-WF-002C], [IMPL-WF-002D]) before listing. A List exception never waives identity.
- Rule: Unless HashiCorp has granted an exception for this resource, implement and register its List with query tests and documentation whenever the target API can [enumerate these objects][impl-list-support]. Verify the operation's scope and returned IDs against the managed resource. A method name, a singleton name or the absence of a subscription-wide operation is not decisive.
- Rule: If no operation can enumerate this resource, explain the verified limitation to the contributor. Recommend stating the reason in the PR description and asking a HashiCorp maintainer for `list-not-supported` or `allow-without-list`. Do not invent a List or grant the exception yourself. If capability is unresolved, identify the evidence needed rather than assuming support or an exemption.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - Upstream contributor guidance in [`guide-new-resource.md`][guide-new-resource] Step 5 and Step 6 says Resource Identity and List Resource implementations are mandatory for all new resources
  - [`guide-list-resource.md`][guide-list-resource] describes the `list-not-supported` exception. The [PR workflow][list-exception-labels] accepts either label. The [filename check][list-filename-check] targets `*_resource.go` and `*_resource_list.go`; it does not establish coverage of a [split list implementation][split-list].

<a name="impl-wf-002a"></a>

### IMPL-WF-002A: Existing resources retrofitting list support should add the full companion set together
- Rule: When adding list support to an existing resource, plan Resource Identity, the list implementation in the parent's layout ([IMPL-WF-001B]), service registration, list-query acceptance coverage, and list-resource docs as one workflow.
- Rule: Do not treat list registration, list tests, or list-resource docs as optional follow-up work when the change is explicitly adding list support to an existing resource.
- **Provenance**: Inferred maintainer convention.
- **Evidence**:
  - Upstream contributor guidance in [`guide-list-resource.md`][guide-list-resource] describes the full list-resource workflow: identity prerequisite, implementation, tests, and docs
  - Upstream provider PR `hashicorp/terraform-provider-azurerm#32192` (`List and identity implementation - azurerm_web_pubsub_custom_certificate`) is a concrete example of retrofitting an existing resource with Resource Identity, list implementation, list tests, and list-resource docs together

<a name="impl-wf-002b"></a>

### IMPL-WF-002B: Protect existing objects from unintended adoption during Create
- Rule: Before the first write in typed or untyped managed Create, [check whether the target already exists][impl-import-checks] unless the user has enabled overwrite. Check the same object or association the write would manage, in the same scope. Reuse a shared check that already does this and propagate its error. An importer or a lookup of the parent alone does not protect the target.
- Rule: With overwrite disabled, return `metadata.ResourceRequiresImport(r.ResourceType(), id)` for an existing target in typed Create, `tf.ImportAsExistsError` in untyped Create, or the equivalent provider conflict error for that target. Proceed only on confirmed absence, such as a target 404 or an absent association in a complete parent response. Return other lookup failures before writing.
- Rule: When `SkipImportCheckOnCreateAndAllowOverwritingExistingResources` is enabled, skip the import-only lookup and rejection. Keep reads needed to validate prerequisites or build the request, including their error handling. For a shared read, gate only the import rejection. Use the checkout's feature accessor.
- Rule: With overwrite disabled, omit the check only for a verified exception, such as a setting that always exists and is updated in place with no separate object to adopt. Preserve the specific reason. An association name, missing standalone GET or lint suppression alone does not establish an exception.
- Rule: Distinguish [validation-only Create][impl-associations] from writing a binding ([IMPL-WF-009]). When the parent establishes the link and Create only verifies it with no separate object to adopt, require the link even with overwrite enabled. Do not reject that prerequisite as a duplicate. If Create writes a binding or membership, check that target under the ordinary rules above.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`guide-new-resource.md`][guide-new-resource] explains the overwrite guard before an upsert. [`reference-acceptance-testing.md`][reference-acceptance-testing] exercises duplicate creation, not an import round trip.
  - [AZR024][azr024] looks for an import error call, including in helpers. [AZR012][azr012] checks its guard. Compare a [delegated check][import-delegated], a [required parent read][import-parent] and an [always-present setting][import-setting].
  - Compare [checking for an existing binding][association-conflict] with [validating parent-created links][association-validate]. Rejecting the required links would prevent every valid Create in the latter design.
  - The provider's [untyped Resource Group Create][untyped-group-create] guards its lookup and `tf.ImportAsExistsError(...)` the same way.

<a name="impl-wf-002c"></a>

### IMPL-WF-002C: Honor early ID persistence and write Resource Identity during Create and Read
- Rule: In typed managed Create, identify the operation that creates the tracked object. Call a synchronous operation directly. For an asynchronous operation use the SDK's `{Operation}CallbackThenPoll` with the [provider callback][impl-callback-identity] so `PersistIDOnCreateBeforePollingForCompletion` controls persistence after acceptance and before polling. Do not apply this requirement to preliminary validation or later updates.
- Rule: If the SDK has no applicable callback helper, trace the actual request, available ID and wait under [IMPL-WF-007]. Verify equivalent behavior with the setting both enabled and disabled before prescribing an alternative. If that cannot be established, explain the gap rather than inventing a method or assuming plain polling preserves the setting.
- Rule: For early persistence without Resource Identity, use `metadata.SetIDCallback(&id)` in typed Create. For identity-enabled resources an ID-only callback is insufficient. Use `metadata.SetIDAndIdentityCallback(&id)` (typed) or `sdk.SetIDAndIdentityCallback(meta, &id, d)` (untyped) for the default identity, or the corresponding callback for the declared identity type. Propagate callback errors and respect a nil callback when early persistence is disabled.
- Rule: On successful creation, set the Terraform ID and, for identity-enabled resources, immediately write the matching identity with `pluginsdk.SetResourceIdentityData` before any fallible follow-up or Read. This applies with or without a callback. Verify both settings before crediting an equivalent helper. Do not wait for Read to supply missing Create identity.
- Rule: For identity-enabled resources, [reconstruct the complete identity][impl-read-identity] on every successful Read of an existing object. Use the typed ID parsed from the saved or imported managed ID and the declared identity type ([IMPL-WF-002D]). Do not rely on identity supplied by Create, prior state or either importer. Propagate setter errors. Return before writing identity on confirmed removal.
- Rule: Share the Read and List transformation under [IMPL-WF-001C]. If the shared helper already writes identity, do not repeat the write. Otherwise each caller must write identity on its own resource data. Verify each List result uses that item's ID and includes its identity before result encoding ([IMPL-WF-002E]).
- **Provenance**: Published upstream standard.
- **Evidence**:
  - The Create walkthrough in [`guide-new-resource.md`][guide-new-resource] distinguishes synchronous calls from asynchronous calls with early ID persistence. The [generated client][generated-polling-client] passes nil from plain `ThenPoll`. Compare [validation and deployment][create-validation] in the same Create method.
  - [`guide-resource-identity.md`][guide-resource-identity] shows both writes in Create and a separate Read write for typed and untyped resources. Compare the [conditional callback][identity-callback], [Create completion][create-completion] and [shared flattener][shared-flattener].
  - The [SDK can reuse saved identity][identity-prior]. Its [Read checks][identity-read-checks] reject an empty identity but skip comparison with the previous identity on the first Read after import. A successful refresh alone does not prove that every key was reconstructed correctly.
  - Compare the shared writer above with a model-only flattener whose [Read][identity-caller-read] and [List][identity-caller-list] callers write identity separately.

<a name="impl-wf-002d"></a>

### IMPL-WF-002D: Match the identity schema, importer and generated coverage
- Rule: For new or changed Resource Identity, establish the actual ID type and supported segments from the registered resource. The current contributor guide excludes `commonids.CompositeResourceID` and custom IDs outside `commonids` and the resource-manager SDK from generator support. Check the target revision and explain a verified inability to implement identity in the PR. Failed test inference alone does not establish that exception.
- Rule: For a [typed resource][impl-identity], implement `sdk.ResourceWithIdentity` with an `Identity()` pointer matching the validated ID. Check how the wrapper builds the schema and importer. For untyped resources, use the same ID in `pluginsdk.GenerateIdentitySchema` and `pluginsdk.ImporterValidatingIdentity` or its `Then` variant. Preserve custom import checks for both ID and identity imports.
- Rule: Match the identity type across declaration, import, callback, Create, Read and any List results. For a virtual identity inherited entirely from the parent, verify the parent's keys under `pluginsdk.ResourceTypeForIdentityVirtual`. A child with its own ID or tests hosted in a parent package is not virtual on that evidence alone.
- Rule: Compare the effective identity schema with [generated identity coverage][tests-identity] under [TEST-PATTERN-019] in the [testing contract](./testing.md). Test generator flags do not change the runtime schema or satisfy [IMPL-WF-002C].
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`guide-resource-identity.md`][guide-resource-identity] describes both implementations, generator limitations and virtual identities. The [typed wrapper][identity-wrapper] and [importer][typed-importer] show both import paths. Compare the [runtime segment mapping][identity-segments] with a [virtual identity override][virtual-identity].

<a name="impl-wf-002e"></a>

### IMPL-WF-002E: Match List queries to the managed resource and Azure scope
- Rule: When adding or changing a List or migrating its parent, verify `Metadata` names the registered managed resource and `ResourceFunc()` supplies that resource's schema and identity schema. Check registration under [IMPL-WF-001D] separately.
- Rule: Choose the [query schema][impl-list-scope] from the actual enumeration operations, not the depth of the ID. For parent-only listing, require and parse the immediate parent ID, list directly beneath it and omit `subscription_id` and `resource_group_name`. For subscription and group listing, honor the provider subscription, explicit override and group restriction. Expose only supported scopes and apply every advertised filter.
- Rule: Trace each result through ID parsing ([IMPL-SCHEMA-006]), shared Read mapping ([IMPL-WF-001C]), identity and encoding. Return the correct identity and the resource state promised by the query. If a summary omits needed values, obtain them before encoding. Apply [IMPL-WF-010] to pagination, deferred requests, diagnostics and early termination.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`guide-list-resource.md`][guide-list-resource] shows typed and untyped wrappers, scope selection, shared flattening and encoding. `Handling List for Sub-resources` covers parent-only queries. The [wrapper][list-schema] supplies the default query schema and extracts both parent schemas.

<a name="impl-wf-002f"></a>

### IMPL-WF-002F: Refresh managed state once after successful Create or typed Update
- Rule: Trace the handoff from [Create][impl-create-handoff] or [typed Update][impl-update-handoff] through the registered handler. In `sdk.Resource` Create and Update, finish the required work and return its result. Do not invoke lifecycle Read directly or through a helper. The typed wrapper skips Read on error and otherwise returns Read's result using the same context and remaining write deadline, not a fresh Read timeout. In untyped Create without that wrapper, explicitly return the result of Read after success.
- Rule: In Create, complete the ID and applicable identity writes under [IMPL-WF-002C]. In both operations, complete required follow-up work under [IMPL-WF-007]. A prerequisite GET or readiness check is not a lifecycle refresh. Propagate failures without continuing to refresh.
- Rule: When only the write response supplies a required state-backed output, save the new value before returning success. Propagate state write errors. Preserve the applicable value through Read's final mapping ([IMPL-WF-001C], [IMPL-WF-002H]), not a previous value superseded by Update. Never persist write-only inputs ([IMPL-SCHEMA-017]).
- **Provenance**: Local safeguard.
- **Evidence**:
  - The [typed interface][typed-create] describes automatic Read. The [Plugin SDK][plugin-sdk-create] supplies the Create deadline and the [wrapper][read-after-create] dispatches both functions. Compare an [untyped return][untyped-create-read] and the two paths in [`guide-resource-identity.md`][guide-resource-identity]. Treating a duplicate lifecycle Read as blocking is a toolkit decision.
  - The [Update interface][update-interface] and [wrapper][read-after-update] explain the successful return in [`guide-new-resource.md`][guide-new-resource]. A [Create follow-up][create-output] and a [later Update][update-output] save a generated output that [Read retains][read-output] because GET cannot supply it.

<a name="impl-wf-002g"></a>

### IMPL-WF-002G: Handle absence in managed operations and select typed data source results
- Rule: During managed Read, remove a resource from Terraform state only when the tracked target is confirmed to no longer exist. If an unexpected error prevents that determination, return the error and preserve the resource ID.
- Rule: In typed managed Read, identify the tracked object, setting or relationship ([IMPL-WF-009]). Verify each [lookup and its result][impl-read-absence] against the persisted target under [IMPL-SCHEMA-006B]. Apply the following decisions to the verified operation, not to the HTTP status or request order alone:

  | Result | Action |
  | --- | --- |
  | The managed target is present | Continue mapping state and applicable identity ([IMPL-WF-002C]). |
  | The target is absent, including a verified service-specific deletion signal | Return `metadata.MarkAsGone(id)` immediately for the managed ID. Do not flatten, write identity or encode state after removal. |
  | A required parent or endpoint is missing and the managed relationship cannot exist without it | Mark the relationship gone, not the related object. |
  | A membership search has not found the managed child or link | Mark it gone only after a successful, complete search of the correct scope ([IMPL-WF-010]). |
  | The target is absent at one location but another valid location remains | Check the alternative. Remove only when all applicable locations confirm absence. |
  | An optional component is absent by design | Represent only that component as absent and continue Read. |
  | A required supplementary lookup fails, even with a 404 | Return the error without clearing the managed ID. |
  | A request fails unexpectedly or required data is incomplete | Return a contextual error. A nil model, partial result, cancellation or timeout alone never proves deletion. |

- Rule: In [typed managed Update][impl-update-absence], if the target or an indispensable parent is missing, return a contextual error and preserve the managed ID. Do not use `MarkAsGone`, clear the ID another way or return success without the required mutation. The Read decisions above apply to lifecycle Read, not to lookups inside Update ([IMPL-WF-002F]).
- Rule: Follow verified alternative lookups before concluding absence. If only an optional component is absent, apply its supported behavior and continue any remaining planned work ([IMPL-PATCH-002]). Propagate unexpected lookup failures without clearing the ID. Neither a 404 alone nor a different resource's behavior establishes which case applies.
- Rule: For [typed managed Delete][impl-delete], parse the persisted ID ([IMPL-SCHEMA-006B]) and establish the removal responsibilities under [IMPL-WF-009]. For an ordinary object use synchronous `Delete` or asynchronous `DeleteThenPoll` under [IMPL-WF-007]. Perform a preliminary lookup only when required, for example to check protection, preserve siblings or obtain cleanup inputs. Do not require a GET or an explicit 404 branch on every Delete.
- Rule: A verified absence satisfies only the corresponding removal. An indispensable parent's absence can establish that a membership cannot exist. A complete search can establish that the exact link is already gone. Skip only the satisfied work and finish any other required detachments, resets, purge or cleanup. Do not infer completion from a status code, missing model or failed lookup.
- Rule: Return a contextual error with the ID intact on unexpected lookup errors, missing required data or failed operations and waits ([IMPL-ERR-001]). Return `nil` only when all applicable responsibilities are satisfied. The typed wrapper does not invoke Read after Delete. Leave ID clearing to the Plugin SDK in new code. Preserve existing `MarkAsGone` on confirmed absence when no work remains.
- Rule: Preserve verified service-specific checks and readiness handling ([IMPL-WF-007]). Do not invent probes for a state-only lifecycle or infer a deletion signal from a sibling. If the lookup semantics are unclear, ask before implementing the affected branch ([IMPL-EVID-002]).
- Rule: In a [typed data source Read][impl-data-source-lookup], return a contextual not-found error when the requested object or an indispensable parent is confirmed absent. Check established alternatives before concluding absence. For a required match, search the correct scope to completion before reporting no match ([IMPL-WF-010]). Never substitute managed removal (`MarkAsGone`), an empty ID or a successful result with invented values for a failed lookup.
- Rule: Establish [how the lookup selects results][impl-data-source-selection] after applying all supported filters. If exactly one object is required, return a contextual ambiguity error for multiple distinct matches. A verified unique key within the requested scope permits selecting its match directly. Do not choose the first or last object by incidental response order or invent a tie-breaker.
- Rule: When the lookup defines a ranking, apply that ordering and any established tie-breaker to the eligible matches. For a collection, preserve all applicable matches within the supported limits. Before accepting a result, process every page that can affect it and propagate required page failures ([IMPL-WF-010]). If the intended selection is unclear, resolve it before implementing ([IMPL-EVID-002]).
- Rule: Propagate unexpected request or search failures and report missing required response data as errors ([IMPL-ERR-001]), not as absence. Continue after a verified optional component is absent, mapping only that component as absent. Return an empty collection for a successful search with no results when the lookup permits it; return an error when it requires a match. Determine this from the supported behavior, not the type name or HTTP status alone.
- **Provenance**: Local safeguard.
- **Evidence**:
  - [`guide-new-resource.md`][guide-new-resource] requires marking a missing resource gone during Read and returning genuine errors. The [typed helper][read-gone] clears the ID and returns nil, which signals absence to the [Plugin SDK][plugin-sdk-read] during refresh. The decision table applies that standard to different lookup purposes.
  - [`guide-new-data-source.md`][guide-new-data-source] requires an error for a missing object. The [data source wrapper][lookup-wrapper] calls Read directly. Compare [required and optional GETs][lookup-optional] with a [required selection][lookup-match], a [collection allowing zero results][lookup-empty] and a [filter requiring results][lookup-filter].
  - The [typed name search][lookup-ambiguity] rejects multiple matches despite the [page describing a first match][lookup-ambiguity-docs]. Compare an [untyped lookup with explicit ordering][lookup-ranked] and its [documented sort direction][lookup-ranked-docs]. A later page can disprove uniqueness or supply a better match. Neither example establishes a universal selection policy.
  - The [Update wrapper][read-after-update] treats nil as success and calls Read with the same resource data. Clearing the ID in Update can therefore pass an empty ID to Read. Preserving it and reporting the failed operation is a toolkit safeguard. Compare an [Update that propagates the GET error][update-delta] with its [Read][update-absence-read] and an [Update requiring its parent][update-parent].
  - A missing [optional component][update-optional] can make its removal unnecessary. An [alternative lookup][update-alternative] can diagnose failover without authorizing a write to the other location.
  - [`guide-new-resource.md`][guide-new-resource] demonstrates `DeleteThenPoll` followed by success. The [typed Delete wrapper][delete-wrapper] returns the callback result directly. The [Plugin SDK][delete-state] clears the ID after success, including before replacement. Swallowing a failure can therefore remove a still-managed object from state.
  - Compare a [direct synchronous Delete][delete-sync], a [verified missing target][delete-absent], an [existing `MarkAsGone` branch][delete-gone] and a [reset requiring the parent model][delete-parent]. A failed lookup cannot establish the same facts as confirmed absence.
  - Compare the [target and optional configuration][read-optional] with a [required related lookup][read-supplementary]. A [relationship][read-membership] can disappear even when both endpoints exist. A [failover lookup][read-alternative] can succeed after the first miss.
  - A [registration][read-registration] tracks effective status, not just an API record. An [ID-only Read][read-state-only] reconstructs state without a remote lookup.

<a name="impl-wf-002h"></a>

### IMPL-WF-002H: Rebuild typed managed Read state and preserve only necessary values
- Rule: When authoring an ordinary typed managed Read for a new resource or an explicit conversion to `sdk.Resource`, start with a [fresh output model][impl-read-state]. Source identifying fields from the parsed ID ([IMPL-SCHEMA-006B]). Populate the remaining fields from the current authoritative results. Do not decode existing state into the output model as a starting point.
- Rule: Carry forward a value only when it belongs in state, still applies in the current mode and Read cannot reconstruct it. Decode into a separate model only when needed and copy just those fields. Check the effective `ResourceData` before overwriting it, including values saved during Create or Update ([IMPL-WF-002F]). On import without a saved value, do not invent one. `Sensitive` alone does not establish masking. Preserve the applicable version trigger, never the write-only input ([IMPL-SCHEMA-017]).
- Rule: Refresh authoritative values including `false`, `0` and empty results. When omission means removal, clear the old value using the schema's absent representation. Do not infer removal or masking from a nil pointer alone. Return failures and incomplete required results under [IMPL-WF-002G] rather than substituting saved state. Resolve unclear semantics under [IMPL-EVID-002].
- Rule: Apply [IMPL-SCHEMA-001] to [managed and computed values][impl-read-ownership] before encoding. An empty previous map does not distinguish an ordinary refresh from a fresh import.
- Rule: Stop on decode or encode errors ([IMPL-ERR-001]). Verify the final writer under [IMPL-WF-001C]. The fresh model is an authoring standard, not a merge requirement. Preserve equivalent existing mappings, including delegated helpers, field-specific reads and decoded output models that refresh or clear every authoritative field.
- **Provenance**: Local safeguard.
- **Evidence**:
  - [`guide-new-resource.md`][guide-new-resource] illustrates a fresh Read model. Compare a [generated output][read-output] with [mode-dependent preservation][read-masked]. The [decoder][read-decode] reads effective values; the [encoder][read-encode] calls `Set` for serialized keys, including [nil pointers][read-nil].

<a name="impl-wf-003"></a>

### IMPL-WF-003: New resources must include the required documentation companions
- Rule: For new resources, plan and implement the primary resource documentation and the corresponding list-resource documentation when a list resource is required.
- Rule: Place list-resource docs under `website/docs/list-resources/` and treat them as part of the default new-resource workflow, not as an optional follow-up.
- Rule: If a new resource is using the maintainer-reviewed exception path that omits the list resource, explicitly document that exception in the PR rather than silently skipping the list-resource docs.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - Upstream contributor guidance in [`guide-new-resource.md`][guide-new-resource] Step 10 says new resources must add documentation for the resource
  - Upstream contributor guidance in [`guide-list-resource.md`][guide-list-resource] Step 7 says list resources require manual documentation under `website/docs/list-resources/`
  - The same upstream workflow now makes list resources mandatory for all new resources unless a maintainer applies the documented exception path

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

<a name="impl-wf-004a"></a>

### IMPL-WF-004A: Register Actions by their public Terraform type
- Rule: For a new Action, create a dedicated `actions/{{ACTION_NAME}}/` package in the owning service. As a toolkit naming convention, use the intended Terraform type with only the leading `azurerm_` removed for both the directory and Go package. Preserve word order. Keep existing package names during maintenance. Never rename a public type to match a package.
- Rule: Under [IMPL-WF-001D], return the [Action factory][impl-actions] from `Registration.Actions()`, not its result. `Metadata` must set `TypeName` to the intended nonempty Terraform type, unique among all Actions in the same provider mode. Resolve the exposed name from `Metadata`, not the package or filename.
- Rule: Implement `sdk.Action` with `Metadata`, `Schema`, `Configure` and `Invoke`. Configure the receiver that runs `Invoke` and verify any required operation client under [IMPL-WF-006A]. `ModifyPlan`, `ValidateConfig` and `ConfigValidators` are optional.
- Rule: Include invocation acceptance tests alongside each new Action and a page under `website/docs/actions/`. Gate tests on the Terraform features used by the invocation, not just the minimum version supporting Actions.
- **Provenance**: Local safeguard.
- **Evidence**:
  - The [service registration][action-registration] returns an [Action factory][action-invoke]. The [AzureRM interface][action-sdk] adds configuration to the [Framework interface][action-interface]. The Framework [indexes Actions by type][action-names] and [configures the receiver before invocation][action-configure].
  - [Existing package and type names can differ][action-package]. Exact matching for new packages is a toolkit convention, not a published HashiCorp requirement.
  - Compare the [Action reference page][action-docs] and [Terraform 1.14 invocation tests][action-tests] with [tests requiring Terraform 1.16 features][action-trigger-tests].

<a name="impl-wf-005"></a>

### IMPL-WF-005: Provider-defined functions must follow the internal provider-function pattern
- Rule: Implement `function.Function` in `package function` under `internal/provider/function/`. For a new function, use the unqualified Terraform name for `{{FUNCTION_NAME}}.go` and `{{FUNCTION_NAME}}_test.go`. Use its Go form for the `{{NAME}}Function` receiver and `New{{NAME}}Function` factory, preserving initialisms such as `ID`. This is a toolkit naming convention. Preserve existing filenames during maintenance.
- Rule: Under [IMPL-WF-001D], add the [factory][impl-functions] directly to the Framework provider's `Functions()`, not a service hook. Set `Metadata`'s `Name` to the intended nonempty name, unique among registered functions. Do not include `azurerm_` or `provider::azurerm::`. The latter belongs only in Terraform calls.
- Rule: Declare ordered parameters and the return type in `Definition`. In `Run`, read the arguments in that order and return the declared shape. Propagate decoding, evaluation and result-setting failures through `response.Error` as `*function.FuncError`. Stop on failure.
- Rule: For a new function with inputs, start both function-level `Definition.Description` and `Definition.MarkdownDescription` with `Takes <inputs> and <operation or result>.` Describe the same behavior in both, preserving qualifications and caveats. This toolkit rule does not apply to `Summary` or parameter descriptions. For a parameterless function, describe the result without inventing inputs. Preserve accurate existing openings during maintenance.
- Rule: Keep evaluation pure. Identical inputs must produce the same result without provider configuration, authentication, remote calls or external side effects. This applies to helpers too.
- Rule: For each new function, document the public signature in `website/docs/functions/{{FUNCTION_NAME}}.html.markdown` and prove the result of the Terraform call with Framework unit tests under [TEST-WF-005].
- **Provenance**: Inferred maintainer convention.
- **Evidence**:
  - The [provider registry][function-registry] returns factories. The Framework [checks names][function-names] from [unqualified metadata][function-metadata] and defines [pure calls and function errors][function-contract].
  - Compare the [string result][function-normalise] and [object result][function-parse] with their [string][function-normalise-docs] and [object][function-parse-docs] reference pages. The [unit tests][function-tests] exercise the registered function through Terraform.
  - The string definition opens with `Takes` and qualifies the operation with `attempts to`. The object definition opens with `Parses`. Requiring a consistent input-and-outcome sentence for new functions is a local safeguard for readers, not a HashiCorp requirement.

<a name="impl-wf-006"></a>

### IMPL-WF-006: Select a stable ARM API version for the service
- Rule: Prefer a single stable ARM API/SDK version per service. If a feature needs a newer version, first submit a separate PR to upgrade the service and verify that its acceptance tests pass before adding the feature.
- Rule: A new preview API exception requires a compelling reason a stable API cannot be used, a service commitment to avoid breaking changes affecting provider users, a specific near-term stable release date committed by the service team, a named contact with deep API knowledge, and agreement between Microsoft and HashiCorp. A feature's preview status is not sufficient. Evaluate schema exposure separately under [IMPL-SCHEMA-007].
- Rule: Record an approved exception in `internal/tools/preview-api-version-linter/exceptions.yml`, sorted by `module`, `service`, then `version`. Run `go run internal/tools/preview-api-version-linter/main.go` after adding an exception or removing a flagged preview dependency.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`guide-api-version.md`][guide-api-version] under `Avoid preview versions`, `Obtaining exception to use preview API`, and `Avoid mixing API versions within the same service`.

<a name="impl-wf-006a"></a>

### IMPL-WF-006A: Select the Azure SDK and configured operation client
- Rule: Decide the Azure client independently of the Terraform SDK ([IMPL-WF-001A]) and ARM version ([IMPL-WF-006]). Identify the target plane, endpoint and operation. Use `hashicorp/go-azure-sdk` for new ARM work and supported data plane operations. Check Giovanni for Azure Storage data plane operations, not account management. Verify any other service-specific client against the checkout; do not infer support from a sibling.
- Rule: Do not build new functionality on the older autorest-based Microsoft Azure SDK for Go. Migrate a resource using it before adding fields. This is not a mandate to migrate an unrelated service, change Terraform SDKs or replace a client solely for a maintenance fix. Trace the operation, not just an auth import.
- Rule: Distinguish Kermit (`github.com/jackofallops/kermit/sdk/`) from the legacy Microsoft SDK (`github.com/Azure/azure-sdk-for-go/services/`). Both can use autorest. Identify the client that sends each request. The Microsoft SDK restriction does not apply to Kermit by association. For a Kermit replacement, verify that `hashicorp/go-azure-sdk` supports the same operation, plane and request semantics at the selected API version. An ARM client for the parent does not establish data plane support for its children.
- Rule: Reuse the [configured client][impl-clients] or endpoint-specific factory that owns the operation, even when another service supplies it. Follow the callback or Framework receiver through the generated service accessor and aggregate getter to the initialized field. Select the accessor by the operation it exposes, not by the directory, `AutoClient` type or an assumed `From` spelling. Preserve a directly returned SDK client without adding a wrapper.
- Rule: For managed operations affected by a client or SDK change, apply [IMPL-SCHEMA-006B] to the [request before and after migration][migration-target], including scope previously supplied by the client.
- Rule: If an operation client is missing, extend its owning service builder or factory with the configured environment, endpoint and authorizer for that plane. Do not assume ARM settings work for a data plane. Propagate every construction error the actual signature returns.
- Rule: Reuse existing aggregate wiring when it already supplies the service client. For a new handwritten registration, add the import, `Client` field and constructor assignment in `Build`. For generated registration, follow `Build` into `buildAutoClients` and preserve generated ownership. Verify initialization and both generated accessor files independently under [IMPL-WF-001D]; a getter alone does not initialize a client.
- Rule: Keep `internal/sdk`, `internal/preflight` and service implementations free of direct and transitive imports of the aggregate `internal/clients` package. Use narrow account, feature and timeout helpers. Check the revision's dependency and concrete-type restrictions separately, including test scope and explicit exceptions. A subpackage is not the aggregate package.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`high-level-overview.md`][high-level-overview] distinguishes Terraform implementations from `Interaction with Azure`. [`best-practices.md`][best-practices] covers `Client & Package Dependencies`; see [AZG014 and AZG015][client-lint].
  - [`guide-new-resource.md`][guide-new-resource] and [`guide-new-data-source.md`][guide-new-data-source] show client configuration and access. Use the checkout's [client options][client-options] for exact field names.
  - [`guide-new-service-package.md`][guide-new-service-package] requires client registration and generation. The provider's [aggregate builder][client-builder] calls the [generated builder][client-generated-builder]. The [accessor generator][client-generator] reads both field sets and uses the builder assignment to locate the local package for an [external SDK type][client-direct-sdk].
  - The checkout illustrates [two accessors in one package][client-accessors], [ordinary `From` returning `AutoClient`][client-single-accessor], a [single-result constructor][client-single-result] and [operation-specific data plane authorization][client-data-plane]. These are supported shapes, not universal constructor or naming requirements.
  - A [Kermit data plane factory][client-kermit-factory] supplies the [actual Read request][client-kermit-read] alongside HashiCorp ARM clients. This is provider precedent, not a blanket prohibition on Kermit or approval for other operations.

<a name="impl-wf-007"></a>

### IMPL-WF-007: Preserve operation deadlines and polling behavior
- Rule: Identify the registered implementation under [IMPL-WF-001A]. Apply these shared checks together with [IMPL-WF-007A] for typed managed resources, [IMPL-WF-007B] for untyped managed Create or [IMPL-WF-007C] for typed data sources. Resolve the default and effective context separately, even for synchronous and delegated callbacks.
- Rule: Preserve the [operation context][errors-timeouts], including its deadline and cancellation, through helpers, prerequisites, requests, polling and follow-up work. Honor shorter and longer user overrides within the caller's deadline. Do not detach work, reapply the default or restart the operation timeout. For a separate check with a shorter budget, derive its context from `ctx`, release it after the check and continue with the parent context.
- Rule: Trace the request and its completion condition in the checkout's client. Distinguish a [request retry][errors-retries] from waiting for an accepted operation. A 429 alone does not justify a custom poller. Do not resubmit an accepted write to check its status.
- Rule: Check the request error first and wait for an accepted asynchronous operation to complete. In typed Create, save the ID and applicable identity ([IMPL-WF-002C]) before any [follow-up readiness check][impl-create-readiness]. Stop on a request, callback, polling or readiness failure and preserve the failing phase ([IMPL-ERR-001]).
- Rule: For each [typed managed Update write][impl-update-completion] or [typed Delete operation][impl-delete-completion], inspect the actual SDK method and response. Call a synchronous operation directly. For a long-running operation use the generated `{Operation}ThenPoll` helper. If only a response poller is available, wait on it with `PollUntilDone(ctx)`. Preserve an existing equivalent wait that checks both request and polling errors. Neither the method name nor the HTTP status alone establishes completion.
- Rule: Finish each Update or Delete prerequisite, including any required service readiness or consistency check, before dependent work ([IMPL-WF-009]). Apply this separately to detachment, reset, deletion, purge and cleanup. Return success only after all required operations and waits succeed. The wrapper's Read cannot complete an outstanding Update, and Delete has no follow-up Read ([IMPL-WF-002G]).
- Rule: Respect the developer's choice of service-specific waits. SDK success can precede readiness. Do not add or remove a wait based only on matching status checks, an exposed field or another implementation. Preserve the chosen behavior unless a change is requested or evidence establishes a defect ([IMPL-EVID-002], [IMPL-EVID-003]).
- Rule: Use an existing SDK poller directly. For a service `pollers.PollerType`, use `pollers.NewPoller` unless the operation requires a different error policy. Verify which errors are retryable before enabling or removing retries. Call the resulting poller's `PollUntilDone(ctx)` method and propagate its error.
- Rule: Establish the service's pending, successful, failed and cancelled outcomes before mapping them. A terminal failure or cancellation must surface as an error, not as pending or success. For a migration, preserve the initial delay, subsequent intervals, timeout budget, completion criteria and error behavior. If parity is unclear or requires a behavior change, identify the gap and obtain approval before changing it.
- **Provenance**: Local safeguard.
- **Evidence**:
  - Reapplying a default can truncate a longer [override][typed-timeout]. Restarting a [provider timeout][untyped-timeouts] can extend an operation past its original deadline even if Terraform cancellation still works.
  - [`guide-new-resource.md`][guide-new-resource] points to a [custom status check][custom-status-check]. Its [caller][poller-create] sets the initial delay separately from the interval returned by `Poll`.
  - The vendored [interface][poller-interface] and [polling loop][polling-loop] define the result, terminal errors and deadline check. A [generated client][generated-polling-client] exposes both a response poller and helpers that wait internally.
  - The Update section of [`guide-new-resource.md`][guide-new-resource] demonstrates a synchronous request and directs authors to `ThenPoll` for long-running operations. Compare a [direct Update][update-delta] that [decodes the result][update-sync] with a [generated operation][update-async] that can [select a poller even on HTTP 200][update-poller]. Crediting verified equivalent waits is a toolkit safeguard.
  - This [typed Update][update-readiness] waits for provisioning and then checks [service readiness][create-readiness-poller]. Another [Update waits before dependent work][update-dependent]. Neither example establishes a readiness requirement for another service.
  - Compare a [synchronous Delete][delete-sync-client] with a [Delete returning a poller][delete-async]. Both accept HTTP 204, but the latter [selects a deletion poller][delete-poller] even without a polling URI. A [separate consistency check][delete-consistency] after `DeleteThenPoll` observes propagation without repeating the DELETE.
  - This [typed Create][create-readiness] saves ID and identity after the SDK operation completes. Its [service poller][create-readiness-poller] checks a different state that can still be pending.
  - A [pre-delete check][pre-delete-check] returns an in-progress result with an error while children are visible. Its [caller][poller-delete] explicitly enables retries for that check, not for the subsequent delete. This illustrates the error policy, not a template for choosing the parent context.

<a name="impl-wf-007a"></a>

### IMPL-WF-007A: Follow the typed managed resource wrapper's deadlines
- Rule: Set a positive timeout on the effective `sdk.ResourceFunc` for typed managed [Create][impl-create-timeout], [Delete][impl-delete-timeout] and, only where [Update is supported][impl-update-support], [Update][impl-update-timeout]. For a new ordinary resource use `30 * time.Minute` for each unless verified service requirements call for a different positive duration. Preserve existing positive defaults through maintenance or migration unless changing them intentionally. An omitted `Timeout` is zero, not the Plugin SDK fallback.
- Rule: Set a positive [typed managed Read timeout][impl-read-timeout] on the effective `sdk.ResourceFunc`. Use `5 * time.Minute` for a new ordinary resource. Preserve a permitted positive default during maintenance or migration unless intentionally changing it. A default above five minutes requires an explicit exception for the registered resource in the target provider's `TestResourcesSupportCustomTimeouts`. Do not apply this limit to user overrides or to the remaining Create or Update time.
- Rule: Use the wrapper's supplied `ctx` under [IMPL-WF-007]. All requests in one Create or Update and the wrapper's automatic Read on success share the remaining write deadline ([IMPL-WF-002F]). Standalone refresh uses the effective Read timeout from state, including a persisted override. The wrapper bounds a custom importer by the declared Read duration; the subsequent refresh is a separate call. Propagate required lookup and mapping failures to the caller ([IMPL-WF-002G], [IMPL-WF-002H], [IMPL-ERR-001]).
- Rule: Check the Delete default even for detachment, reset and intentional state-only release ([IMPL-WF-009]). Distinguish it from the effective timeout supplied for destroy or replacement. A destroy can retain a saved default or override. All required lookups, mutations, waits, purge and cleanup share the remaining Delete time.
- **Provenance**: Local safeguard.
- **Evidence**:
  - [`guide-new-resource.md`][guide-new-resource] uses 30 minutes for Create and Update to allow for rate limiting and for Delete to allow for nested items. This is the toolkit default, not a universal requirement. Compare [Create][create-timeout], [shorter][update-method] and [longer][update-timeout-long] Update durations, and the [overridable `ResourceFunc` default][typed-timeout].
  - The [typed wrapper][create-timeout-wrapper] takes a pointer even for zero. The [provider test][create-timeout-test] checks presence, not positivity. The [Plugin SDK timeout lookup][plugin-sdk-timeout] returns that value before considering a fallback, and [Create dispatch][plugin-sdk-create] applies it to the context.
  - The [provider test][update-timeout-test] pairs Update with its timeout but does not reject zero. The [wrapper][read-after-update] takes the duration from the returned function, including a [delegated Update][update-delegated] with a [shared default][update-partial]. The Plugin SDK [loads timeouts from the diff before saved state][update-timeout-source] and [bounds Update by the effective duration][plugin-sdk-update-timeout].
  - The [wrapper][create-timeout-wrapper] and [provider test][create-timeout-test] also register and check Delete by pointer. The Plugin SDK [carries prior private data into a destroy plan][delete-timeout-plan] and [bounds Delete by the effective duration][plugin-sdk-delete-timeout]. Compare [state-only release][delete-timeout-release] and [a longer Delete][delete-timeout-long].
  - [`guide-new-resource.md`][guide-new-resource] uses five minutes for Read. The [provider test][read-timeout-test] enforces the upper bound and lists exceptions. Compare a [delegated default][read-timeout-delegated] and a [permitted longer Read][read-timeout-exception]. Requiring positivity is a toolkit safeguard: a non-nil zero passes the test but expires immediately when applied.
  - [Refresh][plugin-sdk-refresh] loads saved timeouts before [Read dispatch][plugin-sdk-read-timeout]. The wrapper handles [custom import][read-timeout-import] separately from Read after [Create][read-after-create] or [Update][read-after-update].

<a name="impl-wf-007b"></a>

### IMPL-WF-007B: Use the untyped managed Create timeout
- Rule: Declare a positive `pluginsdk.ResourceTimeout.Create` on the registered resource. Preserve the existing positive default during maintenance or migration unless intentionally changing it. Use `30 * time.Minute` when supplying a missing ordinary default unless verified service requirements call for another duration.
- Rule: In [untyped Create][impl-untyped-create-timeout], use `ctx, cancel := timeouts.ForCreate(meta, d)` and `defer cancel()`. Preserve an existing shared selector such as `timeouts.ForCreateUpdate(meta, d)` when the registered Create path selects the effective Create timeout and releases the context. Compare distinct Create, Update and Read overrides; equal defaults do not establish which operation supplies the deadline.
- Rule: Keep prerequisite GETs and readiness checks within Create under [IMPL-WF-007]. After success, return the explicit lifecycle Read result under [IMPL-WF-002F]. Read may establish its own Read timeout; do not impose the typed wrapper's remaining Create deadline on it.
- **Provenance**: Local safeguard.
- **Evidence**:
  - [`best-practices.md`][best-practices] directs untyped callbacks to pass `meta` to the [provider helpers][untyped-timeouts], which bind the operation timeout to Terraform cancellation and require the caller to cancel. [`guide-resource-identity.md`][guide-resource-identity] illustrates separate Create and Read contexts.
  - Compare [direct Create][untyped-create-timeout] with a [shared selector][untyped-shared-timeout] after the [Plugin SDK marks the new resource][untyped-new-resource]. The latter [returns Read][untyped-create-read], which [selects Read time][untyped-read-timeout].
  - The [provider test][create-timeout-test] checks presence. A nonpositive [selected duration][plugin-sdk-timeout] expires immediately. Positivity and the ordinary [30-minute default][guide-new-resource] are toolkit safeguards, not a universal duration requirement.

<a name="impl-wf-007c"></a>

### IMPL-WF-007C: Distinguish the typed data source default from the supplied Read context
- Rule: For a [typed data source][impl-data-source-timeout], declare a positive Read `Timeout` on the returned `sdk.ResourceFunc`, including delegated implementations. Use `5 * time.Minute` for a new ordinary lookup unless verified service requirements call for a different positive duration. Preserve existing positive defaults during maintenance or migration unless intentionally changing them. The managed Read ceiling does not apply.
- Rule: Check the declaration separately from the `ctx` supplied to data source Read. Preserve that context's remaining deadline and cancellation through helpers, requests, retries, pages and dependent calls ([IMPL-WF-007], [IMPL-WF-010]). Do not infer the callback deadline from a declaration or configured override, or reconstruct it inside the lookup to compensate for SDK dispatch.
- **Provenance**: Local safeguard.
- **Evidence**:
  - [`guide-new-data-source.md`][guide-new-data-source] illustrates five minutes to allow for throttling. The [data source test][lookup-timeout-test] requires only Read, not a numeric limit. The [wrapper][lookup-wrapper] registers even a zero by pointer, so presence alone cannot establish a usable default. Compare [five minutes][lookup-inputs] with [a longer lookup sharing one context][lookup-timeout-long].
  - The [data source dispatch][lookup-apply] and [Read timeout lookup][plugin-sdk-timeout] distinguish the callback budget from the registered default. Reapplying a default can truncate a longer budget; copying a deadline alone loses the caller's cancellation.

<a name="impl-wf-008"></a>

### IMPL-WF-008: Preserve fresh observations when reusing lookup results
- Rule: Reuse a response only where the caller can use the same snapshot. Do not substitute a cached model or cached absence for a required current observation during refresh, import, a data source lookup, an existence check, a read-modify-write update, or polling. Preserve the operation's handling of absence and other errors. An unexpired entry alone does not establish freshness.
- Rule: Before [caching across calls][perf-caching], identify which callers can share the result, what can change it, and how each caller obtains sufficiently current data. Account for the configured client, request scope, and concurrent or external changes where relevant. If freshness or isolation cannot be established, use the authoritative lookup.
- **Provenance**: Local safeguard.
- **Evidence**:
  - [`guide-new-resource.md`][guide-new-resource] and [`guide-new-data-source.md`][guide-new-data-source] distinguish managed Read from a data source lookup on not-found. [`best-practices.md`][best-practices] starts a PUT update from the existing remote object.
  - The [typed wrapper][read-after-update] calls Read after a successful Update. A [readiness poller][readiness-poller] needs consecutive observations.
  - [`guide-list-resource.md`][guide-list-resource] shares the Read flattener with List and allows supplementary lookups. This [List implementation][group-list] can flatten the returned items directly.

<a name="impl-wf-009"></a>

### IMPL-WF-009: Establish ownership before ordering operations
- Rule: Before proposing a new schema, identify what Terraform manages ([IMPL-WF-001A]). Explain the [resource boundary][schema-boundary] using the supported operations, permissions and lifecycle. Decide ownership before grouping or flattening fields ([IMPL-SCHEMA-015], [IMPL-SCHEMA-011]). Preserve shipped boundaries during maintenance unless explicitly changing them. If ownership is unclear, identify the missing fact and ask a maintainer before choosing.
  - Keep intrinsic settings, inseparable child configuration and references managed solely with the parent inline. Prefer a separate resource for an independently managed object. Check identity, API and control-plane or data-plane boundaries, not just the Azure path.
  - For a relationship, prefer an association when the link needs an independent lifecycle, permissions or administrative owner. For a dedicated binding endpoint or a required detach before endpoint destruction, establish what a separate Terraform address would let the user manage or order independently. Recommend an association when that benefit is demonstrated. An ID argument, nested block or separate API call alone is insufficient.
  - Explain who establishes and removes the link and how the endpoints survive independent detachment. These design preferences do not mandate a resource split.
- Rule: When a standalone association exclusively owns a relationship, the parent must not expose a configurable argument or block for that same relationship. Reading the property from Azure or preserving it in a parent request does not require a Terraform schema field. A justified computed-only output exposes the value without granting configuration ownership. Distinguish exclusive ownership from supported inline and standalone alternatives or a parent that establishes links for a coordinator to verify and detach.
- Rule: Leave creation and destruction of separately managed resources to Terraform's dependency graph. Trace both expression references and the HCL `depends_on` meta-argument. Prefer references where they express the dependency; use `depends_on` for verified hidden dependencies. Neither transfers ownership.
- Rule: Within one operation, [sequence the API calls][perf-dependencies] it owns so each prerequisite succeeds before dependent work starts ([IMPL-WF-007]). Do not assume calls are safe to parallelize just because their Terraform resources share no ordering edge.
- Rule: For [separately managed settings and associations][impl-associations], trace both resources' schemas, IDs, reads and writes. Establish ownership per operation down to the property or collection member. Neither an `_association` suffix nor a field exposed in parent state establishes who writes it. Association Create establishes the link unless the parent establishes it and Create verifies it instead ([IMPL-WF-002B]). When the managed target is a binding or membership, verify that target in Read ([IMPL-WF-002G]). A parent lookup alone does not prove membership. Do not infer that a coordination resource can reconstruct all configured links from its ID.
- Rule: Do not introduce competing writers. Each writer sharing a remote object must change only what it owns. Where inline and standalone management are both supported, preserve externally managed settings when the inline configuration is absent. Check explicit removal separately against the target schema and plan. An unrelated parent update must neither discard independently managed values nor reinstate detached ones. Check the actual serialized request and account for overlapping reads and writes under [IMPL-WF-008] and [IMPL-PATCH-002].
- Rule: On association Delete, clear only the owned reference, remove only the matching membership or delete the independently addressable binding, according to the verified API. Preserve both endpoints, other memberships and unrelated configuration. For a separately managed setting with a reset obligation, restore the verified default or inheritance, not an assumed schema default or previous value. Removing state alone does not perform a required detach or reset.
- Rule: For [typed Delete][impl-delete], identify all owned work before the first destructive call. For a coordinator, recover the managed links from persisted data and detach them in the required order. Use a state-only release only when the established lifecycle requires no remote change.
- Rule: Apply [Delete safeguards][impl-delete-protections] to the operation each controls. Trace effective provider defaults and overrides, service protections and request options. If primary deletion is prohibited, a necessary destructive prerequisite is forbidden or a required protection check cannot be resolved, return a contextual error with the ID intact before starting the affected work ([IMPL-WF-002G]). Do not remove children in preparation for a prohibited parent deletion.
- Rule: When only additional destruction is disabled, complete the permitted removal. Detach without destroying a retained object, or soft-delete without purging, as the verified lifecycle requires. Complete required and permitted cleanup under [IMPL-WF-007]. Do not infer permission from ownership alone or invent a feature flag or lookup for an unconditional operation.
- Rule: Establish the [required Delete inputs][impl-delete-inputs] under [IMPL-WF-001C] before destructive work. Trace saved fields through refresh and each supported import ([IMPL-WF-002H]). A successful decode does not prove completeness. Distinguish a verified empty collection from missing links. If required inputs cannot be recovered, return a contextual error with the ID intact ([IMPL-WF-002G]); do not guess ownership or silently skip cleanup.
- **Provenance**: Local safeguard.
- **Evidence**:
  - [`guide-new-resource-vs-inline.md`][guide-new-resource-vs-inline] gives design heuristics and explicitly protects externally created properties under `Both inline and separate`. An [acceptance scenario][inline-ownership-test] distinguishes omission from an explicit empty collection.
  - Compare [a scoped binding][association-conflict] with [membership in a parent collection][association-membership]. A [documented detach prerequisite][association-order] can justify separate coordination even without a binding endpoint. The [coordinator's own lookup][association-lookup] does not enumerate the links.
  - The [association arguments][association-arguments] configure a membership absent from the [parent schema][association-schema]. A full parent write could erase that membership, so [parent Update][association-parent] preserves the current list while the association [adds][association-add] and [removes one member][association-remove]. In another design the [parent establishes links][association-establish], while the association [checks them][association-check] and [detaches them][association-detach].
  - Compare [clearing a reference][association-clear], [deleting a binding][association-delete] and [restoring inheritance][association-reset]. The operation follows the managed responsibility, not the Terraform type name.
  - Compare [conditional purge][delete-purge], [ordered cleanup of generated objects][delete-cleanup] and [intentional release without deletion][delete-release]. These establish different responsibilities, not a general requirement to purge, delete dependencies or leave remote objects untouched.
  - A [parent Delete][delete-prerequisite] stops when its [helper refuses child destruction][delete-refusal]. In contrast, a [detach-only setting][delete-detach] preserves the object after removing the link. A [purge option][delete-option] changes the [serialized request][delete-option-query], not whether Delete runs. Returning success on refusal would let the [Plugin SDK][delete-state] forget an object that still requires management.
  - Terraform [builds and walks the graph][terraform-graph] using references and [explicit dependencies][depends-on]. Compare a [provider-owned follow-up after Create][create-follow-up] with an [association that reads again after locking][association-lock].

<a name="impl-wf-010"></a>

### IMPL-WF-010: Preserve results and errors across pages and streams
- Rule: Trace the [reader or pager][perf-memory] through the configured client to the caller. Preserve the requested scope, filters, and result limits. Process each required item once, including valid final data. Follow the actual continuation and error contract. Do not report a failed or cancelled enumeration as a successful empty or partial result.
- Rule: For a Terraform List iterator, stop when `push` returns false. Report a fatal iteration error through a diagnostic result and return. Keep API calls within the operation deadline ([IMPL-WF-007]). If the wrapper cancels its context before iteration, capture its deadline before returning and use a new context with that same deadline for deferred requests. Do not detach ordinary requests from a live operation context.
- Rule: Before recommending a memory optimization, distinguish what the client buffers from what Terraform needs to retain. Base tuning such as forced garbage collection on measurements of the affected workload, not a fixed item count.
- **Provenance**: Local safeguard.
- **Evidence**:
  - [`guide-list-resource.md`][guide-list-resource] shows result delivery and the `Cancelled Context` exception. Compare the [List wrapper][list-wrapper] with a [deferred lookup][deferred-lookup].
  - A [generated List][generated-list] calls [ExecutePaged][execute-paged] before returning. Another [data source][paged-lookup] checks for errors as it advances. Go specifies separate contracts for [iterators][go-iterators], [byte readers][go-readers], and [blocking garbage collection][go-gc].

<a name="impl-wf-011"></a>

### IMPL-WF-011: Preserve operation behavior when scheduling work
- Rule: This rule covers work inside a provider operation. For competing acceptance tests use [TEST-WF-008] in the [testing contract][TEST-WF-008]. A worker limit cannot serialize separate tests.
- Rule: Before introducing [parallel work][perf-parallelism] or [batching][perf-scale], establish independence under [IMPL-WF-009], client and result ownership, required ordering and the caller's failure policy. Preserve required results and errors. Do not turn an all-items operation into a first-error operation or publish partial success on failure.
- Rule: Trace admission, in-flight work, waits and return under [IMPL-WF-007]. Stop starting requests on observed cancellation, propagate the operation context, join started workers before returning and preserve the triggering failure. Do not let cancelled or unfinished work appear successful.
- Rule: Distinguish worker count, simultaneous requests, request rate and Terraform graph parallelism. Verify what a limit actually bounds. Base limits and delays on the target operation, not sample constants. A delay required only between batches must not extend the final batch.
- **Provenance**: Local safeguard.
- **Evidence**:
  - The provider's [registration loop][registration-loop] waits and collects failures. That is not a universal scheduling policy. Compare [Go cancellation][go-cancellation], [worker completion][go-wait-group] and [Terraform graph traversal][graph-traversal].

<a name="impl-schema-rules"></a>

## Schema and mapping

<a name="impl-schema-001"></a>

### IMPL-SCHEMA-001: Schema requirements must match real behavior
- Rule: `Required`, `Optional`, `Computed`, and validation behavior must reflect real API requirements and established provider conventions.
- Rule: Do not change requiredness, defaults, or accepted values without evidence. An organization's policy alone does not establish a provider requirement. Check the effect on existing resources, including replacement, before introducing a default or narrowing validation ([IMPL-SCHEMA-019]).
- Rule: For [compliance controls][security-compliance-checks], validate the target operation's supported settings and prerequisites. Distinguish a configured control from an assessment result. Preserve the reported status and its scope without inferring broader compliance or noncompliance.
- Rule: For [encryption and TLS settings][security-encryption], distinguish a service guarantee, a provider default, and an explicit user choice for each layer and operation.
- Rule: For [network inputs][security-network], verify the accepted schemes, address forms, and port syntax for each field before selecting a validator. Distinguish what a rule matches from what it does. A source prefix alone does not establish that a rule grants access.
- Rule: For [location and data placement][security-residency], distinguish deployment location, configured replicas, backup settings, and service-reported locations where applicable. Enforce only verified constraints for the target service, operation, and Azure environment. Normalizing or validating a location name does not establish service availability, data residency, or sovereignty.
- Rule: For [path inputs][security-paths], trace the consumer before choosing validation. Preserve supported local file paths and use the service's syntax for remote names. If local file access must stay within a designated directory, enforce that boundary at the file operation on the supported platforms. A string check alone does not establish filesystem containment.
- Rule: Prefer `Optional` with a schema `Default` for a consistent service default. When `Optional` + `Computed` is necessary, for example for a location-dependent default or a compatibility alias, put a `// NOTE: O+C ` comment explaining why between `Optional` and `Computed`. Preserve shipped behavior under [IMPL-SCHEMA-019].
- Rule: In managed Create, use the effective value for required inputs and intentional schema defaults. For [optional scalar inputs][impl-create-presence], compare omission with each accepted zero value (`false`, `0`, `""`) in the serialized request. A nonzero check suffices only when zero cannot be configured or has the same effect as omission. Neither `GetOk` nor a decoded scalar alone distinguishes a meaningful zero from omission.
- Rule: When presence matters, use `pluginsdk.IsExplicitlyNullInConfig` for a declared top-level field with known, available configuration and a known field value. Pass `metadata.ResourceData` in typed Create or `d` in untyped Create. Use the decoded model or `d.Get` for the value, not as evidence of presence. For nested paths, potentially unknown inputs or a checkout without this helper, use [guarded Plugin SDK traversal][azure-raw-config]. Return lookup failures or unresolved required decisions before writing. Keep write-only retrieval under [IMPL-SCHEMA-017].
- Rule: Distinguish omission on Create from [removal after configuration][schema-optional-computed]. With prior state, an omitted `Optional` + `Computed` argument can retain its previous value without calling Update. Establish whether omission relinquishes management, requires an explicit clear to change the value, or promises a reset. Do not turn retention into a reset on an unrelated edit.
- Rule: For a promised in-place reset, make removal alone plan the transition from a non-default value. If the SDK retains the old value and the applicable default is known, use guarded `CustomizeDiff` and `SetNew` under [IMPL-SCHEMA-013] unless equivalent planning already exists. Apply the planned value in Update and report the actual result in Read. Checking raw omission only inside Update cannot trigger it. Verify coverage under [TEST-PATTERN-002].
- Rule: On managed Read and import, report the current effective value of each recoverable field in its Terraform representation. Do not substitute configuration or a schema default for a different remote value. Include service-selected `Optional` + `Computed` values and computed outputs. Apply [IMPL-SCHEMA-008] to omission-equivalent defaults.
- Rule: Establish [ownership by key or property][impl-read-ownership] from the resource's supported behavior. For a fully managed map, include external additions and changes and drop deleted keys, even with no prior state. For mixed ownership, exclude verified internal metadata from the configurable field and map separately exposed outputs to their own fields. Neither prior keys nor configuration alone defines ownership. Leave reconciliation and `ignore_changes` to Terraform.
- Rule: Compare related variants by supported behavior. Align validation, conditional requirements and defaults where the constraints match. Preserve verified API, platform or mode differences. A shared field name does not establish parity, and different `CustomizeDiff` implementations alone do not establish a defect.
- Rule: When a verified capability or parent setting excludes a requested combination, validate the combination rather than silently dropping the request or substituting `false`. Check the resulting configuration even when only the tier or parent changes. Apply [IMPL-SCHEMA-013] to unresolved inputs and [IMPL-SCHEMA-008] to omission and removal.
- **Provenance**: Local safeguard.
- **Evidence**:
  - [`guide-breaking-changes.md`][guide-breaking-changes] covers adding a property with a default. The provider preserves an [additional encryption layer][encryption-layer] during a [key change][encryption-key-change]. Compare [default key selection][default-key] with a [required key source][required-key].
  - The [single-choice TLS validator][single-tls-version] and [multi-choice TLS validator][multiple-tls-versions] default to the same protocol version.
  - [`schema-design-considerations.md`][schema-design-considerations] calls for matching IP, port, and URI validators. Compare [two URI roles in one block][uri-roles], a [single port][single-port], and a [deny rule with wildcard addresses and ports][wildcard-rule].
  - [`guide-new-resource.md`][guide-new-resource] explains location normalization on Read. [Location validation][location-validation] is best effort. Compare [explicit replication locations][replication-locations] and [backup redundancy][backup-redundancy] with [computed location outputs][computed-locations].
  - Compare an [optional retention policy][retention-policy], [profile prerequisites][profile-prerequisites], and a [computed assignment status][assignment-status]. Each describes a different operation, not a general regulatory check.
  - The [provider schema][file-schema] and [Create path][file-create] distinguish a remote directory from a local source file. Go documents the difference between [lexical checks][lexical-paths] and [rooted file access][rooted-access].
  - [`best-practices.md`][best-practices] under `Setting Properties to Optional + Computed` describes alternatives, justified uses, the explanatory comment, and the difference between omission and explicit clearing. Tracing the plan separately is a toolkit safeguard.
  - The Plugin SDK can suppress a [removed computed scalar][update-omission] and treat an [empty computed string][update-empty-string] as unset. Compare the provider's [tier-specific planned reset][update-reset] with [intentional collection retention and explicit clearing][update-retention]. These are distinct supported behaviors, not a universal reset requirement.
  - Compare [ordinary tags and effective storage settings][read-values] with a [relationship written as a tag][read-link-write] and [read into its own field][read-link-state]. The [SDK map diff][read-map-diff] can only plan removal of extra keys visible in refreshed state. [Raw configuration][read-raw-config] may be unavailable.
  - The [Plugin SDK getter][plugin-sdk-get-ok] excludes zero values. The provider's [null check][explicitly-null-config] tests a single raw configuration key, not knownness or a nested path. A [Create mapping][create-presence] uses it before assigning an optional number. Selecting this helper for known top-level inputs is a toolkit convention.
  - [`schema-design-considerations.md`][schema-design-considerations] ties validation to accepted API inputs. The [Linux][linux-schema] and [Windows][windows-schema] schemas use different `computer_name` validators and different `admin_password` constraints.

<a name="impl-schema-002"></a>

### IMPL-SCHEMA-002: Order schema declarations by ID, then by field role
- Rule: For a typed or untyped resource or data source, trace the object's own ID through Create or Read to its [top-level arguments][schema-order]. Skip fixed segments and provider-supplied values. Count a composite parent ID as one argument. Do not promote unrelated references or filters by name.
- Rule: Declare the argument supplying the last user-specified ID segment first, then the remaining distinct ID arguments in path order from the root toward the child. If no argument supplies an ID segment, skip this group.
- Rule: Next place configurable `location` unless already listed, then the remaining required arguments alphabetically, then the remaining optional arguments alphabetically. An `Optional` + `Computed` field is an argument.
- Rule: Place computed-only fields after the arguments, in `Attributes()` for typed implementations. Sort them alphabetically.
- Rule: The `tags` exception applies to both SDKs. Place configurable `tags` last among arguments. In a data source, place computed-only `tags` last among computed fields.
- Rule: This is declaration order, not Go map iteration order. When adding a field to an existing schema, place the addition without reordering unrelated fields.
- **Provenance**: Local safeguard.
- **Evidence**:
  - [`guide-new-resource.md`][guide-new-resource] and [`guide-new-data-source.md`][guide-new-data-source] specify the groups, last user-specified segment first and `tags` exceptions. The [resource][guide-new-fields-to-resource] and [data source][guide-new-fields-to-data-source] extension guides prohibit unrelated reordering.
  - The data source guide names `Attributes()` and applies the ordering to both SDKs. The [untyped equivalent][schema-order-tags] declares computed `zones` before `tags` in the same schema map.
  - The [resource][schema-order-resource] and [lookup][schema-order-lookup] declare the same parents in opposite orders. Root-to-child order for the remaining inputs is a toolkit tie-break, not a HashiCorp requirement. It keeps new declarations consistent with the documented ID path instead of depending on the nearest example.

<a name="impl-schema-003"></a>

### IMPL-SCHEMA-003: Generic fallback validators are last-resort, not the target state
- Rule: Validate strings against the accepted pattern, enum, length, ID, or format. Use `validation.StringIsNotEmpty` alone for non-empty free text when there is no more specific constraint.
- Rule: For numeric API arguments, establish the [unit and accepted values][schema-consistency] for the target operation under [IMPL-EVID-002]. Use `IntBetween` or `FloatBetween` for inclusive ranges and a set validator for discrete choices. Use `IntAtLeast` or `FloatAtLeast` alone only for a verified minimum with no upper bound. An unknown maximum is not evidence of an unbounded range.
- Rule: Check constraints in the units Terraform accepts, accounting for any conversion to and from the API. Do not infer bounds from a numeric SDK type or a similarly named field. Apply [IMPL-SCHEMA-019] before tightening existing validation.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`schema-design-considerations.md`][schema-design-considerations] under `Validation` distinguishes fixed sets, bounded numbers, minimum-only numbers, and free text. Its examples contrast bounded storage size with minimum-only parallelism.
  - [`guide-new-fields-to-resource.md`][guide-new-fields-to-resource] describes minimum string validation. [`guide-breaking-changes.md`][guide-breaking-changes] lists more restrictive validation under `Breaking Schema Changes and Deprecations`.

<a name="impl-schema-004"></a>

### IMPL-SCHEMA-004: Prefer SDK PossibleValues helpers for enum validation unless the real accepted subset is narrower
- Rule: Compare the SDK's `PossibleValuesFor...` result with the [configurable choices][schema-enums] for this field and API version, not all values Azure can return. Apply [IMPL-SCHEMA-008] to defaults and preserve supported inputs under [IMPL-SCHEMA-019]. Prefer the helper in `validation.StringInSlice(...)` only when the sets match.
- Rule: For a narrower supported set, list the supported SDK constants explicitly. If support depends on another input, keep all valid choices available and validate the combination under [IMPL-SCHEMA-001] rather than restricting every configuration to the smallest subset.
- Rule: Do not mix enum values from unrelated services or discriminator types into a field's validation list simply because they appear in the same SDK or provider tree.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`schema-design-considerations.md`][schema-design-considerations] under `Validation` and `The None value or similar` shows why a configurable subset can exclude an API default.
  - Upstream contributor guidance in [`guide-new-fields-to-resource.md`][guide-new-fields-to-resource] says appropriate validation should be added for new properties and stronger patterns should be used when they can be determined

<a name="impl-schema-005"></a>

### IMPL-SCHEMA-005: Prefer inline composition; extract only genuinely complex bespoke validation
- Rule: Check similar fields, the generated SDK, `commonids`, `internal/tf/validation` and the service's `validate` package for a matching validator first. Use it directly, or compose existing helpers in the schema when together they express the constraint.
- Rule: Prefer inline helper composition even when it uses nested combinators. Do not create a custom wrapper function, a service-local `validate/` file, or a wrapper-only unit test merely to move an understandable composition away from the schema.
- Rule: If no helper or clear composition fits, keep a short, self-contained single-field check inline. A single parse is not automatically complex. This does not authorize inline feature switches for next-major schema changes ([IMPL-SCHEMA-019]).
- Rule: Move validation into the same service's `validate/` folder only when the constraint requires genuinely complex bespoke logic that cannot remain clear through composition of established helpers, for example substantial custom control flow, loops, or multi-stage checks.
- Rule: Name genuinely complex validator files for the validated subject where practical, for example `validate/{{VALIDATOR_SUBJECT}}.go`, and add the matching unit test file such as `validate/{{VALIDATOR_SUBJECT}}_test.go`.
- Rule: Do not leave genuinely complex bespoke validation in a long anonymous inline `ValidateFunc` closure. Conversely, do not treat nested helper composition as bespoke logic solely because it spans several lines.
- Rule: Existing legacy validator placement or legacy inline validation outside the changed scope is not, by itself, a migration issue that requires churn-only refactoring.
- **Provenance**: Inferred maintainer convention.
- **Evidence**:
  - [`schema-design-considerations.md`][schema-design-considerations] under `Validation` identifies existing validator sources. A [localized date check][date-validation] illustrates the inline form, not a reason to bypass a matching helper.
  - [Maintainer feedback][validator-review] requested replacing a custom validator and its unit test with inline `validation.All(...)` and `validation.Any(...)` composition.
  - The [merged implementation][validator-merge] applies that inline composition after maintainer approval.
  - Current workspace regression fixtures retain service-local validator files with matching unit tests for genuinely complex bespoke logic while protecting readable inline helper composition

<a name="impl-schema-006"></a>

### IMPL-SCHEMA-006: Normalize resource IDs before setting them into state
- Rule: Choose the parser by the ID's source, not the lifecycle operation. Use the normal typed validator and parser for configured IDs and preserve the registered importer's input checks. Do not relax user input validation to handle Azure response casing. Parse canonical state with the normal typed parser.
- Rule: For ARM IDs consumed from Azure responses, including during import, refresh and List, use the matching SDK or `commonids` `Parse...IDInsensitively` helper or verified equivalent. Check static segment casing on full IDs, nested ID properties and separately parsed scopes. Pass the normalized typed ID into any identity mapping. Individual identity values such as names are not ARM IDs. A state migration correcting known legacy casing can use the same tolerant parsing on the affected stored value.
- Rule: Propagate parse failures. Write the typed helper's canonical `.ID()` to state. For outbound requests, pass the constructed or parsed typed ID to the client, or its `.ID()` when a string is required. Do not compare, store or forward raw Azure ID strings in place of parsing, or lowercase user-supplied names to normalize static segments.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`guide-resource-ids.md`][guide-resource-ids] requires typed normalization of Azure properties and scopes. Its example parser spelling alone does not prove casing tolerance. Compare [Read from state][read-state-id] with [List from Azure][list-azure-id] for the same ID type.
  - The [vendored ID helpers][id-helpers] use strict parsing for validation and expose a separate insensitive parser for API responses. The [identity importer][identity-importer] parses a supplied ID with `false`; a [legacy state upgrade][state-id-upgrade] explicitly repairs historical casing.

<a name="impl-schema-006a"></a>

### IMPL-SCHEMA-006A: Select the configured target for managed Create and typed data source Read
- Rule: Identify the [managed Create target][impl-create-scope] or [typed lookup target][impl-data-source-scope] from the arguments and the actual operation. Build an ID from individual segments with the matching SDK or `commonids` constructor. Validate and parse a supplied full target ID under [IMPL-SCHEMA-006] and use it directly. For an independently subscription-scoped target, use the configured provider subscription unless the operation supports and receives an explicit target override. Do not add a subscription to an ID that has none.
- Rule: When a full parent ID defines the target, inherit all ancestor segments from that parsed ID, including its subscription where present. For an operation taking a scope string, pass the parent's canonical `.ID()`. If the parent ID itself identifies the virtual resource, use it directly. Keep linked IDs independent of the target scope. Determine each segment's role from the schema and operation, not its field name.
- Rule: Enforce a verified same-subscription restriction by rejecting a mismatch before the affected lookup or write, not by replacing a supplied subscription. Do not infer that restriction or add cross-subscription support from an example. Check the configured target against the actual request and resulting state, even if both reuse one ID. For Create include the applicable import check and Resource Identity. For a lookup follow the effective search scope, selection and dependent requests; a result or miss in another scope does not establish the requested outcome ([IMPL-WF-002G]).
- **Provenance**: Local safeguard.
- **Evidence**:
  - [`guide-resource-ids.md`][guide-resource-ids] describes ID construction and [`guide-new-resource.md`][guide-new-resource] demonstrates provider scope. [`guide-resource-identity.md`][guide-resource-identity] distinguishes inherited segments, virtual identities and IDs without subscriptions.
  - Compare a [child of a configured parent][create-parent], a [supported subscription override][create-override] and a [separate linked scope][create-linked]. The [generated request][create-path] uses the constructed ID as its path.
  - [`guide-resource-ids.md`][guide-resource-ids] distinguishes constructing a data source ID from parsing a supplied one. [`guide-new-data-source.md`][guide-new-data-source] illustrates provider scope. Compare a [direct lookup by ID][lookup-direct], a [child inheriting its parent][lookup-parent] and a [service identifier distinct from the ARM subscription][lookup-child-key]. The [generated GET][lookup-path] sends the constructed path, so a substituted subscription can return a namesake without an error.

<a name="impl-schema-006b"></a>

### IMPL-SCHEMA-006B: Preserve the managed target throughout its lifecycle
- Rule: For typed and untyped managed resources, establish the target from Create ([IMPL-SCHEMA-006A]) or the accepted import. Parse the persisted ID under [IMPL-SCHEMA-006] for Read, refresh, Update and Delete. Preserve the same logical object in requests, state and applicable Resource Identity. Propagate parse failures without substituting another target or clearing the ID.
- Rule: Derive [parent IDs][impl-read-scope] from every inherited segment of the persisted ID. Preserve a virtual resource's identifying parent, the exact child or membership key and each composite component's role and order. A miss against a different target cannot establish absence ([IMPL-WF-002G]).
- Rule: Never replace an established segment with provider configuration. Reject a mismatch when a verified restriction requires it. Keep independent links in their own scope. Use provider context to resolve missing information only where the ID format and operation require it, for example to locate a management client for a data-plane URL. Do not infer cross-subscription support or restrictions.
- Rule: For SDK updates, client replacements and refactors, compare the same inputs before and after. Trace affected callers through helpers, client initialization and each revision's request builder to the actual path and final state writes. Distinguish provider, persisted and linked scopes where they can differ. Preserve intended behavior, not a prior defect. For an explicit correction or supported identity transition, verify the resulting target and subsequent operations against that change.
- **Provenance**: Local safeguard.
- **Evidence**:
  - [`guide-resource-ids.md`][guide-resource-ids] describes parsing state after Create and ordered composite IDs. Compare a [parent derived from the child][read-parent] with a [relationship using both components][read-membership].
  - Compare how the [old request builder][read-client-path] and the [replacement builder][read-id-path] select the subscription for the same operation. The former reads the client field; the latter uses the supplied ID.

<a name="impl-schema-006c"></a>

### IMPL-SCHEMA-006C: Publish a stable Terraform ID for a successful typed data source Read
- Rule: On every successful lookup, including a permitted empty result ([IMPL-WF-002G]), write a non-empty [Terraform ID][impl-data-source-id] for what the data source returns. Check the final `.id` independently of the request target ([IMPL-SCHEMA-006A]) and encoded attributes. Use `metadata.SetID(id)` for a typed ID. An equivalent `ResourceData.SetId` or delegated write counts. Apply [IMPL-SCHEMA-006] to ARM IDs.
- Rule: For one object, identify the selected object, even when the request lists its siblings. Use the parent ID for a setting identified by that parent. For a collection or provider-scoped lookup, use the effective scope when it identifies the result. Where the query itself identifies the result, derive a deterministic ID from its non-sensitive identifying inputs. Distinct Terraform addresses can share a scope ID. Do not require every filter in the ID, an ARM path for a non-ARM result or managed Resource Identity.
- Rule: Preserve the established valid ID format unless explicitly correcting it. Equivalent reads of the same logical result must yield the same ID. Do not generate a fresh value per read or depend on incidental result ordering. A genuine change of selected object is not ID instability.
- **Provenance**: Local safeguard.
- **Evidence**:
  - [`guide-new-data-source.md`][guide-new-data-source] illustrates an object ID. Compare a [selected item][lookup-selection], a [parent-owned setting][lookup-direct], a [scoped collection][lookup-empty] and a [query ID][lookup-query]. A changing `.id` can trigger an update or replacement in a dependent resource.
  - The [data source wrapper][lookup-wrapper] delegates Read. With an empty ID, [state construction][lookup-state] returns nil before the [Plugin SDK fallback][lookup-apply] can supply a placeholder. Encoding attributes alone can therefore leave Terraform with null values and no error.

<a name="impl-schema-007"></a>

### IMPL-SCHEMA-007: Preview fields should not be surfaced until they are GA
- Rule: For each newly exposed Azure field, including a computed-only attribute or a newly configurable output, verify [eligibility for that use][schema-preview] independently of API version selection ([IMPL-WF-006]). Wait for General Availability (GA) unless explicit, verifiable approval covers that field on that Terraform surface in the proposed role.
- Rule: If status is unknown and no applicable approval is established, identify the missing evidence and defer that addition. Do not infer maturity or approval from a name, SDK membership, a stable API, a preview API exception or a passing version check. Preserve unchanged shipped fields; they do not authorize new exposure.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`schema-design-considerations.md`][schema-design-considerations] under `Preview Fields` recommends waiting for GA because fields can change or disappear. The field-specific exception is toolkit policy, not a published HashiCorp approval procedure.
  - The [version linter][schema-preview-linter] checks dependencies, not field maturity. A [stable SDK consumer][schema-preview-subset] excludes a private-preview value. Neither establishes approval for a new field.

<a name="impl-schema-008"></a>

### IMPL-SCHEMA-008: Represent Azure `None`-style defaults as omission/null in schema design
- Rule: For a new configurable argument, including `Optional` with `Computed`, check whether an API value such as `None`, `Off`, or `Default` has the same effect as omitting the argument. If so, use Terraform omission/null instead of accepting or defaulting to that literal in the schema. Translate omission to the representation the operation needs and map the returned default back to no selection. For a computed-only attribute, report the value returned by Azure, including `None`.
- Rule: Establish equivalence for the specific field under [IMPL-EVID-002] and [IMPL-SCHEMA-001]. Preserve distinct choices such as disabling rather than inheriting, and existing supported inputs under [IMPL-SCHEMA-019]. A [child default][schema-none-conversion] does not establish that its entire block is absent. A SKU supporting a feature does not establish its default.
- Rule: Verify how Create expresses omission and how Read represents the result, including on import. Check removal separately under [IMPL-PATCH-001] and [IMPL-PATCH-002]; neither a nil pointer nor a normalized state value proves that the previous setting was cleared.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - Upstream contributor guidance in [`schema-design-considerations.md`][schema-design-considerations] under `The None value or similar`
  - The `shutdown_on_idle` example converts one configurable default. The following note explicitly preserves computed-only values. The `SKU fields` section explains that SKU implementations vary.

<a name="impl-schema-009"></a>

### IMPL-SCHEMA-009: Enforce verified collection bounds with `MinItems` and `MaxItems`
- Rule: For each configurable Plugin SDK list or set, apply the [item limits][schema-cardinality] verified for that field and operation. Set `MinItems` for a positive minimum and `MaxItems` for a positive maximum, independently. For a fixed positive count, set both to that count. For an optional singleton block, set only `MaxItems: 1`. Do not invent a missing limit or duplicate native checks with custom validation.
- Rule: Distinguish omission from a supplied empty list. `Required` alone does not reject an empty primitive list. Keep optional inputs omissible and verify whether an explicit empty list is valid before imposing a positive minimum. Check block contents separately under [IMPL-SCHEMA-010] and collection type under [IMPL-SCHEMA-009A].
- Rule: Set neither bound on computed-only outputs. Do not require input bounds on historical state-upgrader schemas or rely on them to limit Azure responses ([IMPL-WF-001C]).
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`schema-design-considerations.md`][schema-design-considerations] bases both limits on API constraints. Compare an [optional pair][schema-cardinality-pair] with a [minimum only][schema-cardinality-minimum]. [`guide-state-migrations.md`][guide-state-migrations] permits omitting both from the prior schema.
  - The Plugin SDK [checks known lengths][plugin-sdk-list-bounds] and [rejects bounds on computed-only fields][plugin-sdk-computed-bounds]. An optional block's [Core minimum][plugin-sdk-core-bounds] can be zero even when the provider checks a supplied block count.

<a name="impl-schema-009a"></a>

### IMPL-SCHEMA-009A: Prefer lists for new collections
- Rule: When choosing [a list or set][schema-collections] for a new Plugin SDK field, use `TypeList` unless the supported Terraform behavior requires set semantics that a list cannot provide. This includes new fields on existing resources. Unordered API results, independent items or a uniqueness constraint alone do not justify `TypeSet`. Check for a stable order compatible with configuration and refresh. If duplicates must be rejected, validate them rather than silently coalescing them.
- Rule: Use `TypeSet` only for necessary membership semantics. Verify what makes two members distinct, including normalization, nested fields and any custom set function. Check that supported distinct values survive and equivalent ones coalesce. Preserve shipped collection types and membership during maintenance and SDK or layout conversions unless an explicit schema migration addresses compatibility.
- **Provenance**: Local safeguard.
- **Evidence**:
  - The list preference is a toolkit choice. The [Plugin SDK][plugin-sdk-set-key] selects a custom or default set function. Its [default nested key][plugin-sdk-set-fields] skips computed-only children when configurable children exist. [`guide-state-migrations.md`][guide-state-migrations] preserves the old type, elements and custom set function in the prior schema.
  - The [SDK schema check][plugin-sdk-list-validation] rejects collection-level validators. A list keeps duplicates visible to `CustomizeDiff`. Mongo Cluster [validates each string][read-feature-list] and [rejects repeated strings][read-feature-uniqueness] separately. Machine Learning Registry [checks normalized locations][read-region-uniqueness] within blocks.
  - Front Door Batch Rule Set [checks rule names and order values for uniqueness][read-rule-uniqueness] while preserving declaration order. Its [acceptance tests][read-rule-validation] expect errors for duplicate names, duplicate orders and out-of-order blocks.

<a name="impl-schema-010"></a>

### IMPL-SCHEMA-010: Optional `TypeList` blocks with no required nested fields need explicit non-empty validation
- Rule: Check each configurable `pluginsdk.TypeList` block independently. If it has no required child, require at least one configured child when the block is present. Keep an optional block omissible. A required field in its parent, a sibling block, a default, or a list length check does not satisfy this requirement.
- Rule: Use `AtLeastOneOf` on the participating optional fields when they may coexist, or `ExactlyOneOf` for a verified exclusive choice. Validate presence, not truthiness. Use [singleton paths][schema-capabilities] only where supported. For repeated elements, enforce the constraint per element rather than checking only index zero.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - Upstream contributor guidance in [`schema-design-considerations.md`][schema-design-considerations] under `Validation for TypeList fields with no Required fields`
  - The example places the same `AtLeastOneOf` paths on both children. The [SDK path check][sdk-path-check] limits traversal to singleton lists.

<a name="impl-schema-011"></a>

### IMPL-SCHEMA-011: Flatten new single-property `MaxItems: 1` blocks unless the service team confirms more fields are coming
- Rule: For a new [singleton wrapper][azure-flatten-example], including one added to an existing resource, expose its single configurable property directly on the parent. Count independent Terraform inputs, not SDK members. Preserve the property's own type and cardinality and construct any required Azure object in the mapping.
- Rule: If the service team has confirmed more fields are coming to that block, keep it and explain that confirmation in a short inline schema comment ([IMPL-CODE-001]). A possible future use or the SDK shape alone does not qualify.
- Rule: A switch users can change while retaining the same settings is an independent input, not a derived value. Preserve both choices ([IMPL-SCHEMA-015]). Do not collapse repeated blocks or rewrite shipped paths during maintenance, package moves or SDK conversions. Assess intentional configuration and state changes under [IMPL-SCHEMA-019] and [IMPL-SCHEMA-018].
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`schema-design-considerations.md`][schema-design-considerations] under `Flattening nested properties` requires flattening or the documented service-team exception. Compare a [flag on its parent][schema-wrapper-flag], a [confirmed expansion][schema-wrapper-expansion] and [independent settings][schema-wrapper-settings].
  - [`guide-breaking-changes.md`][guide-breaking-changes] treats requiring users to rewrite valid configuration as a breaking change.

<a name="impl-schema-012"></a>

### IMPL-SCHEMA-012: Require portal-required inputs unless the API works without them
- Rule: For a new [portal-required input][schema-portal], use `Required` when the Azure Portal marks it required for the same operation and configuration. If the requirement applies only to a particular choice, enforce it only there ([IMPL-SCHEMA-013]). Do not transfer a Create requirement to a computed lookup result.
- Rule: Allow `Optional` only with evidence that the API accepts a request without the property and the resource still performs its intended function. Trace the serialized request. An SDK pointer, `omitempty`, a provider-supplied value or a successful response alone does not establish both facts. Apply [IMPL-SCHEMA-001] to verified defaults.
- Rule: If applicability is unresolved, identify the missing evidence ([IMPL-EVID-002]). Preserve shipped optional inputs during maintenance and migration. Making them required is a breaking change ([IMPL-SCHEMA-019]).
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`schema-design-considerations.md`][schema-design-considerations] under `Required fields in Azure Portal vs API documentation` gives the two-part exception. A [provider schema][schema-portal-required] requires a positive allocation because omission yields zero despite the [optional SDK property][schema-portal-model].
  - [`guide-breaking-changes.md`][guide-breaking-changes] lists making properties required as a breaking schema change.

<a name="impl-schema-013"></a>

### IMPL-SCHEMA-013: Use `GetRawConfig()` in `CustomizeDiff` when validation must distinguish configured values from unknown or zero values
- Rule: When validation depends on what the user configured, use the Plugin SDK diff: `metadata.ResourceDiff.GetRawConfig()` in typed `CustomizeDiff` or `diff.GetRawConfig()` in the untyped callback. Do not substitute CRUD `ResourceData`/`Decode()` or the raw plan for configuration. Use `diff.Get(...)` or `metadata.DecodeDiff(...)` when the effective value suffices and unknowns cannot be confused with zero values. Keep write-only retrieval under [IMPL-SCHEMA-017].
- Rule: In plan-time code, including `DiffSuppressFunc` and called helpers, guard the actual raw `cty.Value` before traversal or conversion. Establish the expected type, knownness (`IsKnown()`) and non-nullness (`!IsNull()`) before reading lengths, iterating, converting collections or extracting scalars such as `True()` or `AsString()`. Check bounds or key existence before indexing. An existing guarantee on every path to the read suffices.
- Rule: A known collection can contain unknown or null items. Check each [nested value][azure-unknown-values] the decision needs. Use `IsWhollyKnown()` when the whole subtree must be known, not for a [block count][errors-validation]. Neither knownness check excludes null. An unrelated guard protects nothing.
- Rule: Distinguish null (no configured value), unknown (even for required inputs), empty collections and explicit `false`, `0` or `""`. Defer only decisions that need an unresolved value. Continue independent checks. Do not infer omission, removal or replacement from an unknown.
- Rule: For new or changed plan checks, verify the outcome for each applicable input above. For SDK conversions, package moves and helper extractions, compare the original and destination paths from each caller to the read. Verify the destination receiver, diagnostics, guards and resulting decisions, not identical syntax. Identify any behavior change separately rather than claiming migration parity.
- Rule: Direct Plugin SDK `GetRawConfigAt(cty.Path)` is also valid for an addressable path. Handle diagnostics before using the result, then guard the value as above. If an ancestor can be unknown, null or empty, inspect it first or use guarded traversal. An unreachable child and a bad path can produce the same diagnostic. Do not discard lookup errors or treat them as null or unknown inputs.
- Rule: Check the target revision's restrictions on `sdk.ResourceMetaData` methods (`GetRawConfig`, `GetRawConfigAt`, `GetRawConfigAsValueMap`, `IsKnownAt`, `IsWhollyKnownAt`, `IsNullAt`). Where reserved for the AzureRM provider team, do not introduce them without confirmed eligibility. This restriction does not cover direct Plugin SDK calls. The boolean wrappers also return `false` on lookup failure.
- Rule: Do not use `pointer.FromEnum(...)` or `pointer.ToEnum[...]` with `diff.Get(...)`, `GetRawConfig()`, decoded schema maps, or other Terraform values inside `CustomizeDiff`; reserve those helpers for the SDK or API enum-pointer boundary.
- **Provenance**: Local safeguard.
- **Evidence**:
  - Upstream contributor guidance in [`best-practices.md`][best-practices] under `Consider the use of GetRawConfig() in CustomizeDiff to handle known-after-apply values` establishes `GetRawConfig()` as the baseline pattern when `d.Get()` or decoded values would make unknowns look unset
  - The [metadata wrappers][raw-config-wrappers] document contributor restrictions. The [Plugin SDK diff][plugin-sdk-diff] uses [cty traversal][cty-traversal], which stops at null or unknown parents.
  - [AZR013][azr013] checks selected plan-time reads for `IsKnown()`. It does not establish [null safety][cty-null] or cover every helper. The wider checks are toolkit safeguards.

<a name="impl-schema-014"></a>

### IMPL-SCHEMA-014: Use full words separated by underscores for new public Terraform names and preserve shipped keys
- Rule: For write-only arguments and their triggers, retain the provider suffixes `_wo` and `_wo_version` under [IMPL-SCHEMA-017]. Apply the naming check separately to the base name.
- Rule: Compare each registered Terraform surface and schema path before and after the change. Preserve shipped keys exactly during maintenance, SDK conversions and package moves, even if abbreviated or missing underscores. A new file or model tag does not make a key new. For an intentional rename, preserve compatibility under [IMPL-SCHEMA-019] and apply the new-name rules to the replacement.
- Rule: Use full words separated by underscores in [new public keys][schema-names], including arguments, blocks, nested fields and computed attributes on existing surfaces. Neither SDK spelling nor a shipped sibling justifies abbreviating or joining words. Keep established terms and suffixes such as `mtls_required`, `_id` and `_in_gb`. Do not rename Go identifiers or API properties.
- Rule: For a new reference to another Terraform-managed resource, identify the target and use its complete name without `azurerm_`, followed by `_id`. Expand verified abbreviations and separate distinct words even in the registered type's spelling. Preserve every meaningful qualifier. Apply a documented naming exception only within its scope ([IMPL-EVID-002]). If the target or wording is unclear, identify the missing evidence rather than guessing.
- Rule: When the Azure Portal or other primary user-facing Azure surface uses a materially clearer name than the REST API property, prefer that marketed or portal terminology in Terraform schema naming unless there is evidence that another surface is the better user anchor.
- Rule: For new numeric durations and sizes, use `_in_` followed by the Terraform unit, plural for time and singular for size. Omit the unit suffix for strings that carry their own units, including ISO 8601 durations.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`reference-naming.md`][reference-naming] recommends full words and the full referenced name. The toolkit resolves a conflict in favour of full words, not literal prefix removal. The [same provider test][schema-name-reference] passes one ID to a shipped `loadbalancer_id` and a new `load_balancer_id` filter. [`guide-breaking-changes.md`][guide-breaking-changes] classifies property renames as breaking.
  - A maintainer requested `virtual_machine_size` for both the [replacement block][schema-name-resource] and the [data source][schema-name-lookup] despite the old `vm_sizes` spelling.
  - [`reference-naming.md`][reference-naming] under `General Property Naming Conventions` contrasts `timeout_in_seconds` and `data_storage_size_in_gb` with `duration = "12h"` and `time_to_live = "P1D"`.
  - Upstream contributor guidance in [`schema-design-considerations.md`][schema-design-considerations] under `Prefer Azure Portal terminology when it differs significantly from the REST API`
  - That guidance says users should be able to correlate Terraform configuration with the portal experience and should align with Azure CLI instead when the portal is not the primary experience

<a name="impl-schema-015"></a>

### IMPL-SCHEMA-015: Group semantically related arguments when a flat schema would scatter one conceptual setting family
- Rule: When a resource has a large set of arguments and the Azure Portal or CLI groups a subset into a coherent settings area, prefer introducing a Terraform block or equivalent grouped shape when that materially reduces cognitive load.
- Rule: Do not preserve a fully flat schema by default when grouping the related settings would make the Terraform surface clearer without hiding real API semantics.
- Rule: For a [new SKU configuration][schema-sku], count independent Terraform inputs that set the same SKU, including optional inputs with defaults. Exclude derived values, fixed request members and computed-only outputs. If the service fixes the SKU and users have no choice, expose no configurable SKU. For one input use a top-level `sku` argument, not `sku_name` or a wrapper. For multiple inputs use one singleton `sku` block, not separate top-level arguments.
- Rule: Preserve shipped SKU paths during maintenance, package moves and SDK conversions ([IMPL-SCHEMA-019]). Honour the documented service-confirmed expansion case in [IMPL-SCHEMA-011]. Otherwise deviate only for a verified technical constraint: document why the standard SKU shape cannot work and how the alternative preserves the inputs ([IMPL-EVID-002]). Neither an SDK object nor a sibling's spelling is an exception.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`schema-design-considerations.md`][schema-design-considerations] recommends considering Portal or CLI grouping and describes two shapes under `SKU fields`. The toolkit makes the SKU choice mandatory so the schema reflects what users can configure, not how Azure encodes it. Compare a [fixed request][schema-sku-fixed], a [single argument][schema-sku-argument] and a [block with optional capacity][schema-sku-block].

<a name="impl-schema-016"></a>

### IMPL-SCHEMA-016: Avoid ambiguous collection-shaped schemas and name configured blocks by their real cardinality
- Rule: When an Azure API models repeated items as a list but multiple entries could target the same semantic slot, redesign the Terraform schema to eliminate ambiguity instead of letting configuration order imply which entry wins.
- Rule: Use singular names for blocks that represent one configured object at a time, even when the underlying schema uses `TypeList` or another repeated container.
- Rule: Use plural names for lists of primitive values and for computed-only collections that return multiple values rather than a single configured object.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - Upstream contributor guidance in [`schema-design-considerations.md`][schema-design-considerations] under `Eliminate ambiguity in collection-typed arguments`
  - That guidance says ambiguous collection-based shapes should be redesigned so the Terraform schema does not permit multiple conflicting values for the same conceptual slot
  - [`reference-naming.md`][reference-naming] recommends these [collection names][schema-collection-names] under `Singular and Plural Block Property Naming Conventions`. The toolkit requires this convention for new public keys so the name reflects how users configure or read the value. Apply [IMPL-SCHEMA-014] to shipped keys.

<a name="impl-schema-017"></a>

### IMPL-SCHEMA-017: Enforce write-only source choices and pair each input with a positive version trigger
- Rule: Mark ordinary password arguments and other fields that carry secrets, including computed results, `Sensitive: true`. Determine sensitivity from the value, not the field name alone. This [redacts normal Terraform output][schema-sensitive]; it does not encrypt or omit values in saved plans or state, or filter provider diagnostics.
- Rule: Distinguish redaction from non-persistence. On Terraform 1.11 or later, `WriteOnly` excludes the argument value from planned and stored resource state. Check separately for copies in other fields. Do not require `WriteOnly` solely because a field is sensitive, or require `Sensitive` on a write-only argument solely because the original field has it.
- Rule: When adding a write-only alternative to a sensitive argument, verify that the original is a user-supplied scalar, not `ForceNew`, `Computed`, a block or a map. Do not give a write-only argument a default or place it inside a set or a `Computed` block, including `Optional` plus `Computed`. Do not add write-only arguments to data sources or provider schemas. Follow the upstream recommendation to omit `PreferWriteOnlyAttribute`; it warns even on supported ordinary inputs.
- Rule: Determine [which value sources are allowed][schema-write-only] from the prior schema and target operation in each mode ([IMPL-SCHEMA-001]). Count configurable sources only, not a computed output or the version. For two alternatives make each `Optional`, prohibit configuring both and require one only in modes that need it. Do not infer the minimum from two `Optional` flags.
- Rule: Pair `<name>_wo` with an ordinary integer `<name>_wo_version`. If the write-only input is optional, make the trigger optional and require both or neither. Never make them conflict. For a required write-only input with no alternative, require both directly. Use `validation.IntAtLeast(1)` for a new trigger; SDK v2 can represent omission as zero. Apply [IMPL-SCHEMA-019] before tightening shipped validation.
- Rule: At the top level and through [singleton lists][schema-capabilities], use reciprocal `RequiredWith` for an optional pair. For an always-required choice, put the same `ExactlyOneOf` group containing both source paths on each alternative without separate conflicts. Otherwise use reciprocal `ConflictsWith` and enforce any conditional minimum separately. If a path crosses a repeated `TypeList`, replace those relationships with equivalent presence checks in `CustomizeDiff` for each element ([IMPL-SCHEMA-010], [IMPL-SCHEMA-013]). Never use one element to satisfy another's requirements.
- Rule: On Create and when the write-only input is selected for Update, retrieve it with `pluginsdk.GetWriteOnly(...)`. Return lookup errors immediately and check for null before conversion. On Read preserve the configured trigger, not the write-only value, including through the ordinary field.
- Rule: For [write-only updates][schema-write-only], use the effective change to the paired version, not the presence of a value, a change to the containing block or a comparison of the secret. A change between valid positive versions triggers rotation in either direction. Send the selected source on each switch. Removing the trigger when switching back must not overwrite the ordinary value with an empty write-only value.
- Rule: Check whether a containing block is present before reading a nested write-only path. If the block was removed, apply the supported removal behavior under [IMPL-PATCH-002] without reading its former child. A missing path is not a null scalar. Do not suppress getter errors to implement removal.
- Rule: Reading a value for validation does not authorize sending it. Do not resend a write-only input on unrelated changes. With an unchanged trigger, supply it only to an operation verified to require it, and verify that doing so cannot cause an unplanned rotation. A missing value in GET alone is not evidence of that requirement ([IMPL-EVID-002]).
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`schema-design-considerations.md`][schema-design-considerations] under `Validation` covers passwords. HashiCorp distinguishes [sensitive display][sensitive-display] from [omitting values][omit-values]. The [SDK schema][sdk-schema] defines the flags separately.
  - [`guide-new-write-only-attribute.md`][guide-new-write-only-attribute] shows optional alternatives, trigger pairing, validation and lifecycle handling. The note under `Adding Validation` recommends against adding the warning shown below it.
  - The [SDK clears write-only plan values][write-only-plan], but the [provider getter][write-only-get] reads raw configuration. The [SDK change check][update-changes] compares old and new values, not their numerical order. Compare [source selection][write-only-switch] and a [validation read][write-only-validation]. Checking the effect of resubmission is a toolkit safeguard.
  - The [raw path lookup][write-only-path] reports an absent path as an error. A [nested expander][write-only-nested] checks for an empty block before looking up its child. That guard does not establish when a service needs the value.
  - The choice of minimum follows the target, not a universal requirement for conflicts. Compare [required alternatives][required-alternatives], [optional alternatives][optional-alternatives] with a [mode-specific requirement][mode-specific-input], and a [required write-only input][required-write-only]. These are provider examples, not additional published requirements.
  - The SDK rejects [write-only defaults][write-only-defaults] and [set or computed parents][write-only-parents]. Its [path check][sdk-path-check] rejects relationships through repeated lists, not the scalar itself. Per-element validation is a toolkit safeguard; no equivalent repeated pair was found in the audited provider.

<a name="impl-schema-018"></a>

### IMPL-SCHEMA-018: Register state upgrades against the schema that wrote the old state
- Rule: When a change needs a state upgrade, preserve the source version's serialization shape in a point-in-time schema, including collection element types and custom set hashes. Do not derive it from a changing live schema or from the current major-version feature flag.
- Rule: For a typed resource, implement `sdk.ResourceWithStateMigration`. In `sdk.StateUpgradeData`, set `SchemaVersion` to the destination and key each `Upgraders` entry by its source version. The upgrade function transforms persisted attributes; it does not set the schema version in the raw attribute map.
- Rule: When registering a [migration chain][migration-state] through AzureRM's `pluginsdk.StateUpgrades`, including through the typed wrapper, retain every step from source `0` through `SchemaVersion - 1`. Map insertion order does not matter. For direct Plugin SDK registration, follow the checkout's actual migration path, including any earlier `MigrateState` steps, rather than imposing the helper's starting key.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`guide-state-migrations.md`][guide-state-migrations] describes the historical `Schema()`, `UpgradeFunc()`, and typed `StateUpgraders()` registration in the walkthrough.
  - The [typed wrapper][state-upgrade-wrapper] calls the [AzureRM helper][state-upgrade-helper], which sorts keys and panics on a missing initial or intermediate step. The [Plugin SDK][state-upgrade-validator] rejects a nonempty chain that does not end immediately before the destination. The zero start is a constraint of this helper, not a general Plugin SDK requirement.

<a name="impl-schema-019"></a>

### IMPL-SCHEMA-019: Preserve current behavior when preparing a next-major breaking change
- Rule: For a schema change intended for the next major release, define the target schema first and restore the currently supported definition under the provider revision's major-release feature flag. Preserve the current CRUD behavior on that branch. Do not silently drop a supported field or change a default in advance of the transition.
- Rule: For a [renamed optional argument with both names available][api-boolean-rename], make both names `Optional` and `Computed` with reciprocal `ConflictsWith` in current-major mode. Deprecate only the old name. In next-major mode keep only the replacement with its target definition. Use one compatibility block, not inline functions that switch individual schema settings.
- Rule: In typed and untyped implementations, honor either configured name on Create and on supported updates. Distinguish an explicit zero value from omission and from a value carried over in state. Map the same remote setting back to the supported names on Read and import. Gate legacy access, not replacement support. Assess stored-state changes separately under [IMPL-SCHEMA-018].
- Rule: For [resource or data source removal][migration-removal], deprecate the type in the current major and gate its registration for the removal release. Verify that the registered implementation actually exposes the warning. If the checkout has no verified mechanism for that surface and replacement status, identify the limitation under [IMPL-EVID-002]; do not invent a successor.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`guide-breaking-changes.md`][guide-breaking-changes] distinguishes schema transitions, changes to defaults, and resource removal. Under `Breaking Schema Changes and Deprecations`, the schema comments require both computed flags and both conflicts. The Create example starts with the replacement and checks whether the legacy input was configured.

<a name="impl-schema-020"></a>

### IMPL-SCHEMA-020: Distinguish invalid configurations from replacement and in-place updates
- Rule: For each affected managed-resource argument, establish whether the resulting configuration is valid on Create. Reject an invalid combination through the applicable validation ([IMPL-SCHEMA-001], [IMPL-SCHEMA-005]). Replacement cannot make it valid. Do not return an error in `CustomizeDiff` or Update merely because a valid configuration requires recreation.
- Rule: For Plugin SDK resources, including typed wrappers, use `ForceNew: true` on an argument when every change requires recreation. If only some changes do, request [conditional replacement][impl-replacement] in `CustomizeDiff` for those transitions only. For a write-only input, evaluate its version trigger and supported source switches under [IMPL-SCHEMA-017], not `ForceNew` on the input. Verify both directions, removal, unchanged inputs and changes to related fields against the actual operation and supported provider behavior.
- Rule: If any supported transition is in place, the registered resource must expose Update and apply every such transition, including the in-place direction of a conditional replacement. Otherwise omit Update; do not add a no-op method. Computed-only outputs do not require Update. For `Optional` + `Computed`, trace an explicit change separately from omission under [IMPL-SCHEMA-001]. Passing schema validation does not prove the plan can be applied.
- Rule: Use a callback that receives the evidence the decision needs. Apply [IMPL-SCHEMA-013] to unknowns and configuration presence. Distinguish an existing object from a plan without prior state, including the second diff after replacement. Request replacement on a changed key and propagate errors from direct `ForceNew` calls.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`guide-new-resource.md`][guide-new-resource] requires replacement or Update coverage and illustrates a valid one-way, capacity-dependent transition with `metadata.ResourceDiff.ForceNew`. [`best-practices.md`][best-practices] explains why unresolved inputs cannot be judged by decoded zero values.
  - The [typed callback][diff-callback], [predicate signatures][diff-predicates] and [Plugin SDK replacement behavior][sdk-replacement] explain the receiver and changed-key checks.
  - Compare [replacement-only arguments][update-immutable] with the [optional Update interface][update-interface]. The [SDK validator][update-validation] rejects a superfluous Update but skips computed fields when checking for a missing one. An in-place [apply without Update][update-apply] fails. The SDK [rejects ForceNew on write-only inputs][update-write-only].

## PATCH and residual state

<a name="impl-patch-001"></a>

### IMPL-PATCH-001: Explicitly disable features in PATCH flows
- Rule: When Azure PATCH behavior preserves omitted values, do not rely on omission to disable a feature.
- Rule: Return complete structures with explicit disabled state where needed to clear residual state reliably.

<a name="impl-patch-002"></a>

### IMPL-PATCH-002: Separate Create from selective Update and default to PUT
- Rule: Determine [Update support][impl-update-support] under [IMPL-SCHEMA-020] first. When Update applies, implement it separately from Create for ordinary typed and untyped managed resources. Do not combine the callbacks or replay Create on Update. Reuse equivalent mappings under [IMPL-WF-001C] and the same SDK operation where appropriate. For an existing virtual resource, credit delegation only when both paths perform the same verified operation, with no separate object to reconcile or Create-only behavior to replay.
- Rule: Apply each independently mutable property only when Terraform plans a change to it. Use `HasChange` or equivalent effective change evidence, not raw configuration or the presence of a decoded value. A [grouped check][impl-update-changes] establishes that **any** member changed, not all. A separate check is unnecessary when the operation can only run for that property's change.
- Rule: Before returning success, apply every supported change in the same in-place plan. For [combined changes][impl-update-sequence], continue to any remaining work unless the selected path already handles it. `ConflictsWith` restricts configuration, not the changes in a switch: removing one input and setting the other can change both.
- Rule: When several requests are needed, preserve the required order under [IMPL-WF-009] and propagate failures. Do not let a later write undo an earlier one. Carry the earlier result forward when sufficient; obtain current values when the next request needs information the earlier payload cannot supply.
- Rule: Carry [supported zero and empty changes][impl-update-values] through the serialized PUT or PATCH. Do not let `GetOk`, a nonzero guard or `omitempty` discard a planned `false`, `0`, `""` or empty collection. A guard is valid when the input is invalid, omission has the same effect or another branch sends the required reset. Check whether Terraform actually plans the change under [IMPL-SCHEMA-001] before diagnosing the writer.
- Rule: Default to GET, modify and PUT the full writable payload. Return a contextual error before writing if the required lookup fails, the model is nil or information needed to preserve existing values is missing. For typed Update, distinguish missing targets from optional components and alternative locations under [IMPL-WF-002G]. Check required nested objects before use. Do not substitute empty structures, Go zero values or the plan-time snapshot for missing required remote state.
- Rule: Modify the retrieved model or build a [separate writable request][impl-update-payload] from it. Preserve unchanged and ignored properties, including required siblings. Omit read-only or write-once fields that the endpoint rejects on update. Verify that a requested removal clears its previous value. Distinguish removal from intentional non-management under [IMPL-SCHEMA-001].
- Rule: For either method, initialize the request and any required nested structures and supply required fields before applying changes as needed. An absent optional object may be created for a change that needs it. Verify what the completed request serializes: an empty object must not unintentionally reset unrelated settings.
- Rule: Use PATCH only if the API offers no PUT or the property can only be set through PATCH because PUT ignores it. Limit a property-specific exception to the properties that need it.
- Rule: In either case, no field updated by PATCH may require clearing unless the request can explicitly send the service's clear value for that field. Verify the serialized payload, including `omitempty` and custom marshaling, against the endpoint's behavior. Distinguish removal from an unrelated change ([IMPL-PATCH-001]).
- Rule: Above each PATCH request, include a comment explaining why PUT cannot be used. This documents an API constraint under [IMPL-CODE-001]; naming the HTTP method alone is not an explanation.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`best-practices.md`][best-practices] under `Separate Create and Update Methods` and `Updates should default to the PUT method` requires separate methods, selective changes for `ignore_changes`, the PUT default, PATCH exceptions, clearing support and the required comment. [`guide-new-resource.md`][guide-new-resource] illustrates the sole mutable argument.
  - Compare [Create][update-create] and [Update][update-delta] using the same client operation. The [SDK change checks][update-changes] distinguish one key from any of several. The [typed decoder][read-decode] reads effective Terraform values, not a fresh API response.
  - The [SDK applies the diff][update-apply] through one Update callback, followed on success by [typed Read][read-after-update]. [Configuration conflicts][update-conflicts] do not make the change checks mutually exclusive. Tracing all writes to their combined effect is a toolkit safeguard.
  - Compare [separate requests][update-separate], a [prerequisite tier change][update-prerequisite] before the [remaining writes][update-remaining] and an [alternative branch][update-child] whose [child creation helper][update-child-create] already includes the changed protocol. These illustrate service-specific choices, not a required request count.
  - The [Plugin SDK getter][plugin-sdk-get-ok] excludes zero values. Compare an [accepted zero retry limit][update-zero-schema] and its [typed assignment][update-zero], a [disabled enum and metadata map][update-disabled] and an [explicit empty list][update-empty-list].
  - The [generated GET][update-get] allocates a model before [decoding the response][update-response]. A non-nil model alone does not establish completeness. Compare [required properties and optional initialization][update-nested], a [PUT built from retrieved fields][update-projection] and a [PATCH initialized before applying changes][update-stub]. These illustrate payload construction, not independent reasons to select PATCH.
  - The [virtual resource][update-virtual] delegates a [single operation][update-virtual-operation] with [one mutable input][update-virtual-schema]. This is provider precedent for that narrow case, not a general exemption for virtual resources.

## Error handling

<a name="impl-err-001"></a>

### IMPL-ERR-001: Use provider-standard error wording
- Rule: Prefer `err` for error variables. Start operation messages with a lowercase description, not `error` or `failed`. Use full forms and omit trailing punctuation. Prefer the parsed ID to the raw ID when identifying the object.
- Rule: Distinguish each [failure phase][errors-operation], including in nested helpers. Add only context missing from the caller and underlying error. Preserve the actual failure, not a diagnosis inferred from status, timing or message fragments ([IMPL-EVID-003]). Apply [IMPL-ERR-002] to ID parsing.
- Rule: Prefix a failed internal provider expectation outside the user's control with `internal-error:`. For a diagnostic with separate summary and detail, use `internal-error` as the summary. Do not label invalid input, a service rejection or an expired deadline internal merely because the provider reports it.
- Rule: Wrap field names (including `model` and `properties`) and important non-sensitive values in backticks. This includes a numeric value reported for an invalid argument.
- Rule: Use `%+v` for the underlying failure in a formatted provider diagnostic. This formats text; preserve error identity where an intermediate caller relies on it. Keep secrets out of messages, wrapped errors, and structured log fields regardless of schema flags. If an error contains a secret, report the operation and safe failure details without reproducing the value. See [sensitive diagnostics][security-sensitive-data].
- Rule: Use `errors.New(...)` for static errors that do not wrap an underlying error and do not require formatting.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`reference-errors.md`][reference-errors] shows `err`, typed IDs, separate request and wait messages, `internal-error`, `%+v` and `errors.New(...)`. [`guide-list-resource.md`][guide-list-resource] uses a separate summary and detail for a missing deadline. Compare the [diagnostic helper][diagnostic-helper].
  - HashiCorp's [log filtering guidance][log-filtering] treats messages and structured fields separately. Schema sensitivity is not a log filter.
  - [`guide-new-resource.md`][guide-new-resource] explicitly names arguments, `model` and `properties`. The [provider's numeric diagnostic][numeric-diagnostic] illustrates the value convention, not a general size limit.

<a name="impl-err-002"></a>

### IMPL-ERR-002: Do not wrap comprehensive ID parser errors with redundant context
- Rule: Verify the [actual parser][errors-parsing] under [IMPL-SCHEMA-006]. When a resource ID parser or validator already returns a comprehensive, safe user-facing error, prefer returning it directly instead of wrapping it with extra `parsing`, `flattening`, or field-name context. Preserve any required diagnostic transport and apply [IMPL-ERR-001] if the error echoes sensitive input.
- Rule: Add wrapping context only when it contributes materially new information that the parser error does not already provide.
- **Provenance**: Inferred maintainer convention.
- **Evidence**:
  - [`reference-errors.md`][reference-errors] explicitly illustrates returning an existing ID parser error directly. [`guide-resource-ids.md`][guide-resource-ids] shows how to locate the parser. Extending the same reasoning to equivalent validator messages is a maintainer convention.
  - Maintainer review guidance in `hashicorp/terraform-provider-azurerm` PR `#31957` comment `discussion_r3137015087`: `since the id parser gives us a comprehensive error message, we don't need any other message with this`
  - The suggested maintainer change there replaces a redundant wrapped parser error with `return results, err`

## Testing

<a name="impl-test-001"></a>

### IMPL-TEST-001: Update tests when implementation behavior changes
- Rule: Check existing coverage before adding tests for material changes to schema behavior, resource behavior or API mapping. Apply [TEST-WF-006] and [TEST-PATTERN-005] in the [testing contract](./testing.md) before selecting unit or acceptance coverage. Cover the changed provider behavior, not the SDK itself.
- For write-only inputs, select the applicable transitions under [TEST-PATTERN-017].
- For state upgrades and next-major renames or removals, apply [TEST-PATTERN-013] and [TEST-PATTERN-014] from the [testing contract](./testing.md) as applicable.

<a name="impl-test-002"></a>

### IMPL-TEST-002: Select checks for the behavior being changed
- Rule: For managed resources apply [TEST-PATTERN-001] and [TEST-PATTERN-002] in the [testing contract](./testing.md) to distinguish Azure existence, import verification and expected-value assertions.
- Rule: For a new data source or materially changed lookup, trace the affected result or diagnostic to [acceptance coverage][tests-lookup] under [TEST-PATTERN-015]. Route uncovered behavior to [`acceptance-testing`](../skills/acceptance-testing/SKILL.md) under [IMPL-TEST-001].

<a name="impl-test-003"></a>

### IMPL-TEST-003: Identify the provider feature change before selecting tests
- Rule: Trace the provider setting from its effective default through the affected operation. Apply [TEST-PATTERN-011] to distinguish a new setting, a material change to existing behavior and routine use of a shared implementation. Check Create import protection and early persistence independently under [IMPL-WF-002B] and [IMPL-WF-002C].
- **Provenance**: Local safeguard.
- **Evidence**:
  - [`guide-new-feature.md`][guide-new-feature] distinguishes configuring a new setting from implementing its effect on the resource.

<a name="impl-code-rules"></a>

## Code clarity

<a name="impl-code-001"></a>

### IMPL-CODE-001: Avoid unnecessary comments
- Rule: Prefer self-documenting code.
- Rule: Preserve required explanations, including the unit-test rationale under [TEST-WF-006] and the PATCH justification under [IMPL-PATCH-002]. For discretionary comments, limit them to non-obvious Azure quirks, SDK workarounds or limitations, irreducibly complex business logic or non-obvious state management.
- Rule: Do not add comments for variable assignments, struct initialization, standard Terraform or Go patterns, self-explanatory function calls, obvious field mappings, or routine error-handling and nil-check flow.
- Rule: For discretionary comments, prefer improving naming, extraction or structure first and comment only on the context that remains unclear.

<a name="impl-code-002"></a>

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

<a name="impl-code-003"></a>

### IMPL-CODE-003: Use the provider revision's copyright policy
- Rule: Check [header applicability][impl-copyright] for every file created, modified or reviewed, even without a header diff. Use the target revision's `.licenserc.yaml`: the path must match `header.paths` and not `header.paths-ignore`. Check the destination of a move. Deleted files need no header. Exclusion removes the requirement; it does not itself prohibit a header.
- Rule: For covered new files and missing headers, use `header.license.content`, including its year, in the file type's comment syntax at the start of the file. Preserve required leading directives. Validate existing headers against the full `header.license.pattern`, not literal equality with `content`. Preserve accepted years.
- Rule: For revisions predating `.licenserc.yaml`, follow their own copyright tooling and contributor guidance. If evidence is unavailable, identify the gap rather than borrowing another revision's policy.
- Reviewer behavior: Compare the selected snapshot and its policy with the base. Name the files with violations introduced by the change. For missing headers recommend the revision's supported fix, then verification. For malformed headers identify the correction and verification; do not assume the missing-header command repairs them. Never run fixes during review or recommend `make generate` for headers.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [Best practices][best-practices] directs contributors to add missing headers and retain the year on existing headers.
  - [The provider license configuration][license-config] defines coverage, the template for missing headers and the accepted pattern. [CI][header-ci] and the [make targets][header-targets] distinguish adding missing headers from checking them. Applying the check across toolkit workflows is a local safeguard.

<!-- Contract Rule References -->

[IMPL-CODE-001]: ./implementation.md#impl-code-001
[IMPL-CODE-002]: ./implementation.md#impl-code-002
[IMPL-ERR-001]: ./implementation.md#impl-err-001
[IMPL-ERR-002]: ./implementation.md#impl-err-002
[IMPL-EVID-002]: ./implementation.md#impl-evid-002
[IMPL-EVID-003]: ./implementation.md#impl-evid-003
[IMPL-PATCH-001]: ./implementation.md#impl-patch-001
[IMPL-PATCH-002]: ./implementation.md#impl-patch-002
[IMPL-SCHEMA-001]: ./implementation.md#impl-schema-001
[IMPL-SCHEMA-004]: ./implementation.md#impl-schema-004
[IMPL-SCHEMA-005]: ./implementation.md#impl-schema-005
[IMPL-SCHEMA-006]: ./implementation.md#impl-schema-006
[IMPL-SCHEMA-006A]: ./implementation.md#impl-schema-006a
[IMPL-SCHEMA-006B]: ./implementation.md#impl-schema-006b
[IMPL-SCHEMA-007]: ./implementation.md#impl-schema-007
[IMPL-SCHEMA-008]: ./implementation.md#impl-schema-008
[IMPL-SCHEMA-009A]: ./implementation.md#impl-schema-009a
[IMPL-SCHEMA-010]: ./implementation.md#impl-schema-010
[IMPL-SCHEMA-011]: ./implementation.md#impl-schema-011
[IMPL-SCHEMA-013]: ./implementation.md#impl-schema-013
[IMPL-SCHEMA-014]: ./implementation.md#impl-schema-014
[IMPL-SCHEMA-015]: ./implementation.md#impl-schema-015
[IMPL-SCHEMA-017]: ./implementation.md#impl-schema-017
[IMPL-SCHEMA-018]: ./implementation.md#impl-schema-018
[IMPL-SCHEMA-019]: ./implementation.md#impl-schema-019
[IMPL-SCHEMA-020]: ./implementation.md#impl-schema-020
[IMPL-TEST-001]: ./implementation.md#impl-test-001
[IMPL-WF-001]: ./implementation.md#impl-wf-001
[IMPL-WF-001A]: ./implementation.md#impl-wf-001a
[IMPL-WF-001B]: ./implementation.md#impl-wf-001b
[IMPL-WF-001C]: ./implementation.md#impl-wf-001c
[IMPL-WF-001D]: ./implementation.md#impl-wf-001d
[IMPL-WF-001E]: ./implementation.md#impl-wf-001e
[IMPL-WF-002B]: ./implementation.md#impl-wf-002b
[IMPL-WF-002C]: ./implementation.md#impl-wf-002c
[IMPL-WF-002D]: ./implementation.md#impl-wf-002d
[IMPL-WF-002E]: ./implementation.md#impl-wf-002e
[IMPL-WF-002F]: ./implementation.md#impl-wf-002f
[IMPL-WF-002G]: ./implementation.md#impl-wf-002g
[IMPL-WF-002H]: ./implementation.md#impl-wf-002h
[IMPL-WF-005]: ./implementation.md#impl-wf-005
[IMPL-WF-006]: ./implementation.md#impl-wf-006
[IMPL-WF-006A]: ./implementation.md#impl-wf-006a
[IMPL-WF-007]: ./implementation.md#impl-wf-007
[IMPL-WF-007A]: ./implementation.md#impl-wf-007a
[IMPL-WF-007B]: ./implementation.md#impl-wf-007b
[IMPL-WF-007C]: ./implementation.md#impl-wf-007c
[IMPL-WF-008]: ./implementation.md#impl-wf-008
[IMPL-WF-009]: ./implementation.md#impl-wf-009
[IMPL-WF-010]: ./implementation.md#impl-wf-010
[REVIEW-SCOPE-005]: ./code-review.md#review-scope-005
[TEST-PATTERN-001]: ./testing.md#test-pattern-001
[TEST-PATTERN-002]: ./testing.md#test-pattern-002
[TEST-PATTERN-005]: ./testing.md#test-pattern-005
[TEST-PATTERN-011]: ./testing.md#test-pattern-011
[TEST-PATTERN-013]: ./testing.md#test-pattern-013
[TEST-PATTERN-014]: ./testing.md#test-pattern-014
[TEST-PATTERN-015]: ./testing.md#test-pattern-015
[TEST-PATTERN-017]: ./testing.md#test-pattern-017
[TEST-PATTERN-019]: ./testing.md#test-pattern-019
[TEST-WF-004]: ./testing.md#test-wf-004
[TEST-WF-005]: ./testing.md#test-wf-005
[TEST-WF-006]: ./testing.md#test-wf-006
[TEST-WF-008]: ./testing.md#test-wf-008

<!-- Cross-Document Section Anchors -->

[api-boolean-rename]: ../companions/implementation/api-evolution-patterns.md#api-boolean-rename
[azure-flatten-example]: ../companions/implementation/azure-patterns.md#azure-flatten-example
[azure-raw-config]: ../companions/implementation/azure-patterns.md#azure-raw-config
[azure-unknown-values]: ../companions/implementation/azure-patterns.md#azure-unknown-values
[errors-operation]: ../companions/implementation/error-patterns.md#errors-operation
[errors-parsing]: ../companions/implementation/error-patterns.md#errors-parsing
[errors-retries]: ../companions/implementation/error-patterns.md#errors-retries
[errors-timeouts]: ../companions/implementation/error-patterns.md#errors-timeouts
[errors-validation]: ../companions/implementation/error-patterns.md#errors-validation
[impl-actions]: ../companions/implementation/implementation-guide.md#impl-actions
[impl-associations]: ../companions/implementation/implementation-guide.md#impl-associations
[impl-callback-identity]: ../companions/implementation/implementation-guide.md#impl-callback-identity
[impl-clients]: ../companions/implementation/implementation-guide.md#impl-clients
[impl-collections]: ../companions/implementation/implementation-guide.md#impl-collections
[impl-copyright]: ../companions/implementation/implementation-guide.md#impl-copyright
[impl-create-handoff]: ../companions/implementation/implementation-guide.md#impl-create-handoff
[impl-create-inputs]: ../companions/implementation/implementation-guide.md#impl-create-inputs
[impl-create-presence]: ../companions/implementation/implementation-guide.md#impl-create-presence
[impl-create-readiness]: ../companions/implementation/implementation-guide.md#impl-create-readiness
[impl-create-scope]: ../companions/implementation/implementation-guide.md#impl-create-scope
[impl-create-timeout]: ../companions/implementation/implementation-guide.md#impl-create-timeout
[impl-data-source-id]: ../companions/implementation/implementation-guide.md#impl-data-source-id
[impl-data-source-inputs]: ../companions/implementation/implementation-guide.md#impl-data-source-inputs
[impl-data-source-lookup]: ../companions/implementation/implementation-guide.md#impl-data-source-lookup
[impl-data-source-scope]: ../companions/implementation/implementation-guide.md#impl-data-source-scope
[impl-data-source-selection]: ../companions/implementation/implementation-guide.md#impl-data-source-selection
[impl-data-source-timeout]: ../companions/implementation/implementation-guide.md#impl-data-source-timeout
[impl-data-sources]: ../companions/implementation/implementation-guide.md#impl-data-sources
[impl-delete]: ../companions/implementation/implementation-guide.md#impl-delete
[impl-delete-completion]: ../companions/implementation/implementation-guide.md#impl-delete-completion
[impl-delete-inputs]: ../companions/implementation/implementation-guide.md#impl-delete-inputs
[impl-delete-protections]: ../companions/implementation/implementation-guide.md#impl-delete-protections
[impl-delete-timeout]: ../companions/implementation/implementation-guide.md#impl-delete-timeout
[impl-ephemeral]: ../companions/implementation/implementation-guide.md#impl-ephemeral
[impl-flatten]: ../companions/implementation/implementation-guide.md#impl-flatten
[impl-functions]: ../companions/implementation/implementation-guide.md#impl-functions
[impl-generation]: ../companions/implementation/implementation-guide.md#impl-generation
[impl-helpers]: ../companions/implementation/implementation-guide.md#impl-helpers
[impl-identity]: ../companions/implementation/implementation-guide.md#impl-identity
[impl-import-checks]: ../companions/implementation/implementation-guide.md#impl-import-checks
[impl-list-scope]: ../companions/implementation/implementation-guide.md#impl-list-scope
[impl-list-support]: ../companions/implementation/implementation-guide.md#impl-list-support
[impl-mapping]: ../companions/implementation/implementation-guide.md#impl-mapping
[impl-new-service]: ../companions/implementation/implementation-guide.md#impl-new-service
[impl-read-absence]: ../companions/implementation/implementation-guide.md#impl-read-absence
[impl-read-identity]: ../companions/implementation/implementation-guide.md#impl-read-identity
[impl-read-ownership]: ../companions/implementation/implementation-guide.md#impl-read-ownership
[impl-read-scope]: ../companions/implementation/implementation-guide.md#impl-read-scope
[impl-read-state]: ../companions/implementation/implementation-guide.md#impl-read-state
[impl-read-timeout]: ../companions/implementation/implementation-guide.md#impl-read-timeout
[impl-registration]: ../companions/implementation/implementation-guide.md#impl-registration
[impl-replacement]: ../companions/implementation/implementation-guide.md#impl-replacement
[impl-resource-package]: ../companions/implementation/implementation-guide.md#impl-resource-package
[impl-state-writes]: ../companions/implementation/implementation-guide.md#impl-state-writes
[impl-untyped-create-timeout]: ../companions/implementation/implementation-guide.md#impl-untyped-create-timeout
[impl-update-absence]: ../companions/implementation/implementation-guide.md#impl-update-absence
[impl-update-changes]: ../companions/implementation/implementation-guide.md#impl-update-changes
[impl-update-completion]: ../companions/implementation/implementation-guide.md#impl-update-completion
[impl-update-handoff]: ../companions/implementation/implementation-guide.md#impl-update-handoff
[impl-update-inputs]: ../companions/implementation/implementation-guide.md#impl-update-inputs
[impl-update-payload]: ../companions/implementation/implementation-guide.md#impl-update-payload
[impl-update-sequence]: ../companions/implementation/implementation-guide.md#impl-update-sequence
[impl-update-support]: ../companions/implementation/implementation-guide.md#impl-update-support
[impl-update-timeout]: ../companions/implementation/implementation-guide.md#impl-update-timeout
[impl-update-values]: ../companions/implementation/implementation-guide.md#impl-update-values
[migration-package-move]: ../companions/implementation/migration-guide.md#migration-package-move
[migration-registration]: ../companions/implementation/migration-guide.md#migration-registration
[migration-removal]: ../companions/implementation/migration-guide.md#migration-removal
[migration-state]: ../companions/implementation/migration-guide.md#migration-state
[migration-target]: ../companions/implementation/migration-guide.md#migration-target
[perf-caching]: ../companions/implementation/performance-optimization.md#perf-caching
[perf-dependencies]: ../companions/implementation/performance-optimization.md#perf-dependencies
[perf-memory]: ../companions/implementation/performance-optimization.md#perf-memory
[perf-parallelism]: ../companions/implementation/performance-optimization.md#perf-parallelism
[perf-scale]: ../companions/implementation/performance-optimization.md#perf-scale
[schema-boundary]: ../companions/implementation/schema-patterns.md#schema-boundary
[schema-capabilities]: ../companions/implementation/schema-patterns.md#schema-capabilities
[schema-cardinality]: ../companions/implementation/schema-patterns.md#schema-cardinality
[schema-collection-names]: ../companions/implementation/schema-patterns.md#schema-collection-names
[schema-collections]: ../companions/implementation/schema-patterns.md#schema-collections
[schema-consistency]: ../companions/implementation/schema-patterns.md#schema-consistency
[schema-enums]: ../companions/implementation/schema-patterns.md#schema-enums
[schema-names]: ../companions/implementation/schema-patterns.md#schema-names
[schema-none-conversion]: ../companions/implementation/schema-patterns.md#schema-none-conversion
[schema-optional-computed]: ../companions/implementation/schema-patterns.md#schema-optional-computed
[schema-order]: ../companions/implementation/schema-patterns.md#schema-order
[schema-portal]: ../companions/implementation/schema-patterns.md#schema-portal
[schema-preview]: ../companions/implementation/schema-patterns.md#schema-preview
[schema-sensitive]: ../companions/implementation/schema-patterns.md#schema-sensitive
[schema-sku]: ../companions/implementation/schema-patterns.md#schema-sku
[schema-write-only]: ../companions/implementation/schema-patterns.md#schema-write-only
[security-compliance-checks]: ../companions/implementation/security-compliance.md#security-compliance-checks
[security-encryption]: ../companions/implementation/security-compliance.md#security-encryption
[security-network]: ../companions/implementation/security-compliance.md#security-network
[security-paths]: ../companions/implementation/security-compliance.md#security-paths
[security-residency]: ../companions/implementation/security-compliance.md#security-residency
[security-sensitive-data]: ../companions/implementation/security-compliance.md#security-sensitive-data
[tests-identity]: ../companions/testing/testing-guidelines.md#tests-identity
[tests-lookup]: ../companions/testing/testing-guidelines.md#tests-lookup
[troubleshoot-provider]: ../companions/implementation/troubleshooting-decision-trees.md#troubleshoot-provider

<!-- External Sources and Examples -->

[action-configure]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-framework/internal/fwserver/server_invokeaction.go#L49-L83
[action-docs]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/website/docs/actions/virtual_machine_power.html.markdown
[action-interface]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-framework/action/action.go#L8
[action-invoke]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/compute/actions/virtual_machine_power/action.go
[action-names]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-framework/internal/fwserver/server_actions.go#L56-L93
[action-package]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/managedredis/actions/managed_redis_flush_databases/action.go#L73
[action-registration]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/compute/registration.go
[action-sdk]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/sdk/action.go#L13-L45
[action-tests]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/compute/actions/virtual_machine_power/action_test.go#L23
[action-trigger-tests]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/dataprotection/actions/data_protection_resource_guard_unlock_delete/action_test.go#L16-L29
[assignment-status]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/policy/resources/policy_virtual_machine_configuration_assignment/data_source.go#L63
[association-add]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/network/resources/private_endpoint_application_security_group_association/r_create.go#L77-L109
[association-arguments]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/network/resources/private_endpoint_application_security_group_association/r_schema.go#L12-L29
[association-check]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/cdn/resources/cdn_frontdoor_custom_domain_association/r_read.go#L64-L81
[association-clear]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/network/resources/subnet_network_security_group_association/r_delete.go#L92-L98
[association-conflict]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/monitor/resources/monitor_data_collection_rule_association/r_create.go#L29-L42
[association-delete]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/monitor/resources/monitor_data_collection_rule_association/r_delete.go#L20-L30
[association-detach]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/cdn/resources/cdn_frontdoor_custom_domain_association/r_delete.go#L32-L48
[association-establish]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/cdn/resources/cdn_frontdoor_route/r_create.go#L60-L79
[association-lock]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/network/resources/subnet_network_security_group_association/r_create.go#L88
[association-lookup]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/cdn/resources/cdn_frontdoor_custom_domain_association/r_read.go#L19-L42
[association-membership]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/network/resources/private_endpoint_application_security_group_association/r_read.go#L67-L84
[association-order]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/website/docs/r/cdn_frontdoor_custom_domain_association.html.markdown#L119-L123
[association-parent]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/network/resources/private_endpoint/r_update.go#L33-L67
[association-remove]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/network/resources/private_endpoint_application_security_group_association/r_delete.go#L69-L94
[association-reset]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/loganalytics/resources/log_analytics_workspace_table/r_delete.go#L31-L46
[association-schema]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/network/resources/private_endpoint/r_schema.go
[association-validate]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/cdn/resources/cdn_frontdoor_custom_domain_association/r_create.go#L16-L44
[azr012]: https://github.com/katbyte/azproviderlint/blob/v0.20.0/checks/AZR/AZR012_import_check_ignores_overwrite_flag/README.md
[azr013]: https://github.com/katbyte/azproviderlint/blob/v0.20.0/checks/AZR/AZR013_raw_config_unknown_value/README.md
[azr024]: https://github.com/katbyte/azproviderlint/blob/v0.20.0/checks/AZR/AZR024_create_missing_existing_check/README.md
[backup-redundancy]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/cosmos/resources/cosmosdb_account/r_expand.go#L170
[best-practices]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/best-practices.md
[building-the-provider]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/building-the-provider.md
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
[computed-locations]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/storage/resources/storage_account/r_schema.go#L739
[create-collections]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/storage/resources/storage_account_queue_properties/r_create.go#L78-L134
[create-completion]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/appservice/resources/service_plan/r_create.go#L49
[create-expander]: https://github.com/hashicorp/terraform-provider-azurerm/blob/9b857752adca1691e6f0daad7cf519e254452f3c/internal/services/privatednsresolver/resources/private_dns_resolver_forwarding_rule/r_create.go#L75
[create-follow-up]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/storage/resources/storage_account/r_create.go#L215
[create-linked]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/appservice/resources/app_service_environment_v3/r_create.go#L32-L59
[create-output]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/storage/resources/storage_account_local_user/r_create.go#L78-L101
[create-override]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/costmanagement/resources/cost_anomaly_alert/r_create.go#L33-L37
[create-parent]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/apimanagement/resources/api_management_workspace/r_create.go#L31-L36
[create-path]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/go-azure-sdk/resource-manager/apimanagement/2024-05-01/workspace/method_createorupdate.go#L59
[create-presence]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/apimanagement/resources/api_management_diagnostic/r_create.go#L55-L61
[create-primitives]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/networkmanager/resources/network_manager/r_create.go#L78-L83
[create-readiness]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/dataprotection/resources/data_protection_backup_instance_cosmosdb_account/r_create.go#L85-L104
[create-readiness-poller]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/dataprotection/custompollers/data_protection_backup_instance_poller_20260601.go#L36-L70
[create-set]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/mssql/resources/mssql_job_target_group/r_create.go#L65-L96
[create-timeout]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/netapp/resources/netapp_backup_policy/r_create.go#L26
[create-timeout-test]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/provider/provider_test.go#L68-L91
[create-timeout-wrapper]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/sdk/wrapper_resource.go#L51-L83
[create-validation]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/azurestackhci/resources/stack_hci_deployment_setting/r_create.go#L57-L68
[cty-null]: https://github.com/hashicorp/terraform-provider-azurerm/blob/9b857752adca1691e6f0daad7cf519e254452f3c/vendor/github.com/hashicorp/go-cty/cty/value.go#L83
[cty-traversal]: https://github.com/hashicorp/terraform-provider-azurerm/blob/9b857752adca1691e6f0daad7cf519e254452f3c/vendor/github.com/hashicorp/go-cty/cty/walk.go#L30
[custom-status-check]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/maps/custompollers/maps_account_poller.go
[date-validation]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/network/resources/custom_ip_prefix/r_schema.go#L52
[debugging-the-provider]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/debugging-the-provider.md
[default-key]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/storage/resources/storage_account/r_expand.go#L48
[deferred-lookup]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/servicebus/resources/servicebus_queue/list.go#L80
[delete-absent]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/eventhub/resources/eventhub_consumer_group/r_delete.go#L20-L32
[delete-async]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/go-azure-sdk/resource-manager/machinelearningservices/2025-06-01/workspaces/method_delete.go#L52-L99
[delete-cleanup]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/azurestackhci/resources/stack_hci_deployment_setting/r_delete.go#L46-L98
[delete-consistency]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/compute/resources/gallery_application_version/r_delete.go#L27-L39
[delete-detach]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/compute/resources/virtual_machine_implicit_data_disk_from_source/r_delete.go#L67-L84
[delete-diff]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/grpc_provider.go#L1431-L1442
[delete-gone]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/mssql/resources/mssql_failover_group/r_delete.go#L28-L39
[delete-input-option]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/newrelic/resources/new_relic_monitor/r_delete.go#L22-L38
[delete-input-read]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/newrelic/resources/new_relic_monitor/r_read.go#L82-L86
[delete-input-set]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/resource/resources/resource_provider_registration/r_delete.go#L27-L42
[delete-option]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/machinelearning/resources/ai_foundry/r_delete.go#L29-L37
[delete-option-query]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/go-azure-sdk/resource-manager/machinelearningservices/2025-06-01/workspaces/method_delete.go#L43-L49
[delete-parent]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/mssql/resources/mssql_job_schedule/r_delete.go#L32-L55
[delete-poller]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/go-azure-sdk/sdk/client/resourcemanager/poller.go#L55-L62
[delete-prerequisite]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/netapp/resources/netapp_backup_vault/r_delete.go#L32-L43
[delete-purge]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/managedhsm/resources/key_vault_managed_hardware_security_module_key/r_delete.go#L47-L65
[delete-refusal]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/netapp/resources/netapp_backup_vault/r_read.go#L131-L160
[delete-release]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/authorization/resources/role_management_policy/r_delete.go#L15-L24
[delete-state]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/resource.go#L945-L966
[delete-sync]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/apimanagement/resources/api_management_workspace/r_delete.go#L17-L34
[delete-sync-client]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/go-azure-sdk/resource-manager/apimanagement/2024-05-01/workspace/method_delete.go#L49-L77
[delete-timeout-long]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/mssqlmanagedinstance/resources/mssql_managed_instance/r_delete.go#L16-L20
[delete-timeout-plan]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/grpc_provider.go#L1063-L1068
[delete-timeout-release]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/appservice/resources/web_app_active_slot/r_delete.go#L13-L22
[delete-wrapper]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/sdk/wrapper_resource.go#L74-L77
[depends-on]: https://developer.hashicorp.com/terraform/language/meta-arguments/depends_on
[development-overrides]: https://developer.hashicorp.com/terraform/cli/config/config-file#development-overrides-for-provider-developers
[diagnostic-helper]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/sdk/framework_resource.go#L171
[diff-callback]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/sdk/wrapper_resource.go#L136
[diff-predicates]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/tf/pluginsdk/customize_diff.go#L19
[empty-service-registration]: https://github.com/hashicorp/terraform-provider-azurerm/pull/33849
[encryption-key-change]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/storage/resources/storage_account/r_update.go#L125
[encryption-layer]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/storage/resources/storage_account/r_schema.go#L667
[ephemeral-docs]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/website/docs/ephemeral-resources/key_vault_secret.html.markdown
[ephemeral-factory]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/keyvault/resources/key_vault_secret/ephemeral.go
[ephemeral-names]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-framework/internal/fwserver/server_ephemeralresources.go#L58-L94
[ephemeral-open]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-framework/internal/fwserver/server_openephemeralresource.go#L63-L101
[ephemeral-registration]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/keyvault/registration.go
[ephemeral-sdk]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/sdk/ephemeral_resource.go#L14-L32
[execute-paged]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/go-azure-sdk/sdk/client/client.go#L664
[explicitly-null-config]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/tf/pluginsdk/explicitly_null_config.go#L11-L21
[file-create]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/storage/resources/storage_share_file/r_create.go#L93
[file-schema]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/storage/resources/storage_share_file/resource.go#L33
[framework-hooks]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/sdk/framework_service_registration.go
[framework-provider]: https://github.com/hashicorp/terraform-provider-azurerm/blob/573ba15352ef718503e63aadca2e59f5697f617c/internal/provider/framework/provider.go#L577
[function-contract]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-framework/function/doc.go
[function-metadata]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-framework/function/metadata.go#L15-L19
[function-names]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-framework/internal/fwserver/server_functions.go#L142-L176
[function-normalise]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/provider/function/normalise_resource_id.go
[function-normalise-docs]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/website/docs/functions/normalise_resource_id.html.markdown
[function-parse]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/provider/function/parse_resource_id.go
[function-parse-docs]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/website/docs/functions/parse_resource_id.html.markdown
[function-registry]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/provider/framework/provider.go#L614-L619
[function-tests]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/provider/function/parse_resource_id_test.go#L18-L47
[generated-list]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/go-azure-sdk/resource-manager/resources/2023-07-01/resourcegroups/method_list.go#L70
[generated-polling-client]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/vendor/github.com/hashicorp/go-azure-sdk/resource-manager/network/2025-07-01/virtualnetworks/method_createorupdate.go
[generation-check]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/.github/workflows/pr-checks-combined.yaml#L558-L583
[generation-ids]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/tools/generator-resource-id/main.go#L50-L102
[generation-membership]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/provider/services.go#L252
[generation-targets]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/GNUmakefile#L130-L142
[go-cancellation]: https://pkg.go.dev/context#WithCancelCause
[go-gc]: https://pkg.go.dev/runtime#GC
[go-iterators]: https://pkg.go.dev/iter#Seq
[go-readers]: https://pkg.go.dev/io#Reader
[go-wait-group]: https://pkg.go.dev/sync#WaitGroup
[graph-traversal]: https://developer.hashicorp.com/terraform/internals/graph#walking-the-graph
[group-list]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/resource/resources/resource_group/list.go#L91
[guide-api-version]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-api-version.md
[guide-breaking-changes]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-breaking-changes.md
[guide-list-resource]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-list-resource.md
[guide-new-data-source]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-data-source.md
[guide-new-feature]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-feature.md
[guide-new-fields-to-data-source]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-fields-to-data-source.md
[guide-new-fields-to-resource]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-fields-to-resource.md
[guide-new-resource]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-resource.md
[guide-new-resource-vs-inline]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-resource-vs-inline.md
[guide-new-service-package]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-service-package.md
[guide-new-write-only-attribute]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-write-only-attribute.md
[guide-opening-a-pr]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-opening-a-pr.md
[guide-resource-identity]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-resource-identity.md
[guide-resource-ids]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-resource-ids.md
[guide-state-migrations]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-state-migrations.md
[header-ci]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/.github/workflows/pr-checks-combined.yaml#L134-L152
[header-targets]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/GNUmakefile#L234-L240
[high-level-overview]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/high-level-overview.md
[id-helpers]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/vendor/github.com/hashicorp/go-azure-helpers/resourcemanager/commonids/storage_account.go
[identity-callback]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/sdk/resource_id_callback.go#L20
[identity-caller-list]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/dataprotection/resources/data_protection_backup_vault_resource_guard_association/list.go#L91-L118
[identity-caller-read]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/dataprotection/resources/data_protection_backup_vault_resource_guard_association/r_read.go#L44-L58
[identity-importer]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/tf/pluginsdk/imports.go
[identity-prior]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/resource_data.go#L842-L866
[identity-read-checks]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/grpc_provider.go#L959-L988
[identity-segments]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/tf/pluginsdk/resource_identity.go#L56
[identity-wrapper]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/sdk/wrapper_resource.go#L180
[import-delegated]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/policy/helpers/assignment_resource_base.go#L68-L91
[import-parent]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/communication/resources/communication_service_email_domain_association/r_create.go#L61-L113
[import-setting]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/cosmos/resources/cosmosdb_postgresql_coordinator_configuration/r_create.go#L18-L48
[inline-ownership-test]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/network/resources/network_security_group/resource_test.go#L67
[label-interfaces]: https://github.com/hashicorp/terraform-provider-azurerm/blob/573ba15352ef718503e63aadca2e59f5697f617c/internal/sdk/service_registration.go#L44
[lexical-paths]: https://pkg.go.dev/path/filepath#IsLocal
[license-config]: https://github.com/hashicorp/terraform-provider-azurerm/blob/main/.licenserc.yaml
[linux-schema]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/compute/resources/linux_virtual_machine/r_schema.go
[list-azure-id]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/appservice/resources/service_plan/list.go#L75
[list-exception-labels]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/.github/workflows/pr-check-list-resources-required.yaml#L27-L47
[list-filename-check]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/scripts/checks/enforce-list-for-new-resources.sh
[list-schema]: https://github.com/hashicorp/terraform-provider-azurerm/blob/573ba15352ef718503e63aadca2e59f5697f617c/internal/sdk/list_resource.go#L39
[list-wrapper]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/sdk/list_resource.go#L68
[location-validation]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/vendor/github.com/hashicorp/go-azure-helpers/resourcemanager/location/validation.go#L18
[log-filtering]: https://developer.hashicorp.com/terraform/plugin/log/filtering
[lookup-ambiguity]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/dns/resources/dns_zone/data_source.go#L153-L180
[lookup-ambiguity-docs]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/website/docs/d/dns_zone.html.markdown#L31-L33
[lookup-apply]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/resource.go#L1073-L1100
[lookup-child-key]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/apimanagement/resources/api_management_subscription/data_source.go#L132-L148
[lookup-direct]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/storage/resources/storage_account_static_website/data_source.go#L77-L105
[lookup-empty]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/compute/resources/managed_disks/data_source.go#L265-L318
[lookup-filter]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/systemcentervirtualmachinemanager/resources/system_center_virtual_machine_manager_inventory_items/data_source.go#L109-L130
[lookup-inputs]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/relay/resources/relay_namespace/data_source.go#L102-L127
[lookup-match]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/subscription/resources/location/data_source.go#L109-L141
[lookup-optional]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/automation/resources/automation_runbook/data_source.go#L131-L166
[lookup-parent]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/netapp/resources/netapp_volume_bucket/data_source.go#L61-L76
[lookup-path]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/go-azure-sdk/resource-manager/netapp/2026-05-01/buckets/method_get.go#L21-L32
[lookup-query]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/appconfiguration/resources/app_configuration_keys/data_source.go#L172-L224
[lookup-ranked]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/compute/resources/image/data_source.go#L175-L206
[lookup-ranked-docs]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/website/docs/d/image.html.markdown#L31
[lookup-resource]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/compute/resources/orchestrated_virtual_machine_scale_set/r_schema.go#L23-L75
[lookup-selection]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/subscription/resources/location/data_source.go#L93-L128
[lookup-state]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/resource_data.go#L425-L434
[lookup-subset]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/compute/resources/orchestrated_virtual_machine_scale_set/data_source.go#L29-L36
[lookup-timeout-long]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/appservice/resources/linux_function_app/data_source.go#L323-L365
[lookup-timeout-test]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/provider/provider_test.go#L32-L66
[lookup-validation]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/sdk/wrapper_validate.go#L15-L35
[lookup-wrapper]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/sdk/wrapper_data_source.go#L51-L59
[migration-layout-example]: https://github.com/hashicorp/terraform-provider-azurerm/blob/aad5b95eb773f91ba4e90a9342d4260b7f0e5556/internal/services/relay/registration.go#L41-L66
[migration-layout-guidance]: https://github.com/hashicorp/terraform-provider-azurerm/blob/17b456953713f61a3a057fbf59231d458db0d833/contributing/topics/high-level-overview.md#L73
[migration-sdk-example]: https://github.com/hashicorp/terraform-provider-azurerm/blob/3010203590be6b8533a79e80ed5100fddf9af0da/internal/services/relay/registration.go#L37-L62
[mode-specific-input]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/mysql/resources/mysql_flexible_server/r_create.go#L75
[model-decoder]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/sdk/resource_decode.go#L231
[model-encoder]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/sdk/resource_encode.go#L103
[model-nested]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/resource/resources/resource_provider_registration/r_models.go#L6-L18
[model-set]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/sdk/resource_decode.go#L155-L157
[model-single]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/resource/resources/resource_provider_feature_registration/r_models.go#L6-L13
[multiple-tls-versions]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/servicebus/resources/servicebus_namespace/r_schema.go#L101
[numeric-diagnostic]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/postgres/resources/postgresql_flexible_server/resource.go#L271
[omit-values]: https://developer.hashicorp.com/terraform/language/manage-sensitive-data#omit-values-from-state-and-plan-files
[optional-alternatives]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/mysql/resources/mysql_flexible_server/r_schema.go#L41
[paged-lookup]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/appconfiguration/resources/app_configuration_keys/data_source.go#L179
[plugin-sdk-computed-bounds]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/schema.go#L1167-L1174
[plugin-sdk-core-bounds]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/core_schema.go#L213-L234
[plugin-sdk-create]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/resource.go#L835-L850
[plugin-sdk-delete-timeout]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/resource.go#L886-L901
[plugin-sdk-diff]: https://github.com/hashicorp/terraform-provider-azurerm/blob/9b857752adca1691e6f0daad7cf519e254452f3c/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/resource_diff.go#L491
[plugin-sdk-get-ok]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/resource_data.go#L190-L220
[plugin-sdk-list-bounds]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/schema.go#L2098-L2125
[plugin-sdk-list-validation]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/schema.go#L1189-L1194
[plugin-sdk-list-write]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/field_writer_map.go#L118-L160
[plugin-sdk-provider]: https://github.com/hashicorp/terraform-provider-azurerm/blob/573ba15352ef718503e63aadca2e59f5697f617c/internal/provider/provider.go#L60
[plugin-sdk-read]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/resource.go#L302-L310
[plugin-sdk-read-timeout]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/resource.go#L852-L867
[plugin-sdk-refresh]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/resource.go#L1107-L1163
[plugin-sdk-set-fields]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/serialize.go#L90-L120
[plugin-sdk-set-key]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/schema.go#L519-L538
[plugin-sdk-set-order]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/set.go#L238-L246
[plugin-sdk-set-write]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/field_writer_map.go#L285-L360
[plugin-sdk-timeout]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/resource_data.go#L552-L583
[plugin-sdk-update-timeout]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/resource.go#L869-L884
[poller-create]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/maps/resources/maps_account/r_create.go
[poller-delete]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/resource/resources/resource_group/r_delete.go
[poller-interface]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/vendor/github.com/hashicorp/go-azure-sdk/sdk/client/pollers/interface.go
[polling-loop]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/vendor/github.com/hashicorp/go-azure-sdk/sdk/client/pollers/poller.go
[pre-delete-check]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/resource/custompollers/resource_group_prevent_delete_poller.go
[profile-prerequisites]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/databricks/resources/databricks_workspace/resource.go#L98
[raw-config-wrappers]: https://github.com/hashicorp/terraform-provider-azurerm/blob/9b857752adca1691e6f0daad7cf519e254452f3c/internal/sdk/raw_config.go
[read-after-create]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/sdk/wrapper_resource.go#L57-L66
[read-after-update]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/sdk/wrapper_resource.go#L121-L133
[read-alternative]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/postgres/resources/postgresql_flexible_server_virtual_endpoint/r_read.go#L35-L59
[read-client-path]: https://github.com/hashicorp/terraform-provider-azurerm/blob/6ddb8872cc49523f3d1735c3baed2c7136473670/vendor/github.com/Azure/azure-sdk-for-go/services/appinsights/mgmt/2020-02-02/insights/apikeys.go#L258-L267
[read-collections]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/monitor/resources/monitor_scheduled_query_rules_alert_v2/r_flatten.go#L61-L161
[read-decode]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/sdk/resource_decode.go#L52-L78
[read-encode]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/sdk/resource_encode.go#L17-L37
[read-feature-list]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/mongocluster/resources/mongo_cluster/r_schema.go#L96-L105
[read-feature-uniqueness]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/mongocluster/resources/mongo_cluster/r_schema.go#L343-L352
[read-gone]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/sdk/resource.go#L220
[read-id-path]: https://github.com/hashicorp/terraform-provider-azurerm/blob/933ca1ad3f96e067f76825a0a83024abed41145e/vendor/github.com/hashicorp/go-azure-sdk/resource-manager/applicationinsights/2015-05-01/componentapikeysapis/method_apikeysget.go#L21-L29
[read-link-state]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/applicationinsights/resources/application_insights_standard_web_test/r_flatten.go#L25-L43
[read-link-write]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/applicationinsights/resources/application_insights_standard_web_test/r_create.go#L56-L60
[read-map-diff]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/schema.go#L1533-L1570
[read-masked]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/apimanagement/resources/api_management_workspace_named_value/r_read.go#L30-L63
[read-membership]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/communication/resources/communication_service_email_domain_association/r_read.go#L54-L104
[read-nil]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/sdk/resource_encode.go#L241-L244
[read-optional]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/appservice/resources/static_web_app/r_read.go#L34-L117
[read-order]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/cdn/resources/cdn_frontdoor_batch_rule_set/definition.go#L117-L136
[read-output]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/storage/resources/storage_account_local_user/r_read.go#L31-L48
[read-parent]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/appservice/resources/linux_web_app_slot/r_read.go#L96-L128
[read-raw-config]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/resource_data.go#L725-L744
[read-region-uniqueness]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/machinelearning/resources/machine_learning_registry/r_schema.go#L149-L163
[read-registration]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/resource/resources/resource_provider_feature_registration/r_read.go#L38-L45
[read-rule-uniqueness]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/cdn/resources/cdn_frontdoor_batch_rule_set/definition.go#L997-L1025
[read-rule-validation]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/cdn/resources/cdn_frontdoor_batch_rule_set/resource_test.go#L515-L533
[read-state-id]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/appservice/resources/service_plan/r_read.go#L22
[read-state-only]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/containers/resources/container_registry_task_schedule_run_now/r_read.go#L15-L27
[read-supplementary]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/authorization/resources/marketplace_role_assignment/r_read.go#L79-L85
[read-timeout-delegated]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/policy/helpers/assignment_resource_base.go#L203-L266
[read-timeout-exception]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/resource/resources/resource_provider_registration/r_read.go#L89-L91
[read-timeout-import]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/sdk/wrapper_resource.go#L102-L115
[read-timeout-test]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/provider/provider_test.go#L92-L107
[read-values]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/mongocluster/resources/mongo_cluster/r_read.go#L92-L111
[readiness-poller]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/resource/custompollers/resource_group_create_poller.go#L52
[reference-acceptance-testing]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/reference-acceptance-testing.md
[reference-errors]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/reference-errors.md
[reference-naming]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/reference-naming.md
[registration-loop]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/resourceproviders/registration.go#L57
[replication-locations]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/cosmos/resources/cosmosdb_account/r_create.go#L59
[required-alternatives]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/keyvault/resources/key_vault_secret/r_schema.go#L26
[required-key]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/storage/resources/storage_encryption_scope/r_schema.go#L33
[required-write-only]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/search/resources/search_service_datasource_blob/r_schema.go#L44
[resource-metadata]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/sdk/resource.go#L207
[retention-policy]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/storage/resources/storage_account/r_schema.go#L462
[rooted-access]: https://pkg.go.dev/os#Root
[schema-cardinality-minimum]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/domainservices/resources/active_directory_domain_service_trust/r_schema.go#L34-L42
[schema-cardinality-pair]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/datafactory/resources/data_factory_integration_runtime_azure_ssis/r_schema.go#L182-L191
[schema-design-considerations]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/schema-design-considerations.md
[schema-name-lookup]: https://github.com/hashicorp/terraform-provider-azurerm/pull/30260#discussion_r2590643303
[schema-name-reference]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/loadbalancer/resources/lb_backend_address_pool/list_test.go#L62-L72
[schema-name-resource]: https://github.com/hashicorp/terraform-provider-azurerm/pull/30260#discussion_r2590605954
[schema-order-lookup]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/network/resources/subnet/data_source.go#L32-L46
[schema-order-resource]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/network/resources/subnet/r_schema.go#L24-L39
[schema-order-tags]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/network/resources/public_ip/data_source.go#L135-L137
[schema-portal-model]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/go-azure-sdk/resource-manager/devopsinfrastructure/2025-09-20/pools/model_organization.go#L6-L12
[schema-portal-required]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/manageddevopspools/resources/managed_devops_pool/r_schema.go#L67-L75
[schema-preview-linter]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/tools/preview-api-version-linter/main.go
[schema-preview-subset]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/apimanagement/resources/api_management_standalone_gateway/r_schema.go#L42-L47
[schema-sku-argument]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/storage/resources/storage_discovery_workspace/r_schema.go#L105-L114
[schema-sku-block]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/apimanagement/resources/api_management_standalone_gateway/r_schema.go#L33-L58
[schema-sku-fixed]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/cdn/resources/cdn_frontdoor_edge_action/r_create.go#L48-L52
[schema-wrapper-expansion]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/recoveryservices/resources/backup_policy_vm/r_schema.go#L49-L60
[schema-wrapper-flag]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/containers/resources/kubernetes_cluster/r_schema.go#L1504-L1516
[schema-wrapper-settings]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/cdn/resources/cdn_frontdoor_firewall_policy/r_schema.go#L410-L427
[sdk-path-check]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/schema.go#L1210
[sdk-replacement]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/resource_diff.go#L336
[sdk-schema]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/schema.go#L390
[sensitive-display]: https://developer.hashicorp.com/terraform/plugin/best-practices/sensitive-state#using-sensitive-flag-functionality
[service-generator]: https://github.com/hashicorp/terraform-provider-azurerm/blob/573ba15352ef718503e63aadca2e59f5697f617c/internal/tools/generator-services/main.go
[service-lists]: https://github.com/hashicorp/terraform-provider-azurerm/blob/573ba15352ef718503e63aadca2e59f5697f617c/internal/provider/services.go#L147
[shared-expander]: https://github.com/hashicorp/terraform-provider-azurerm/blob/9b857752adca1691e6f0daad7cf519e254452f3c/internal/services/apimanagement/resources/api_management/r_expand.go#L169
[shared-flattener]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/appservice/resources/service_plan/r_flatten.go#L58
[single-port]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/loadbalancer/resources/lb_probe/r_schema.go#L38
[single-tls-version]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/storage/resources/storage_account/r_schema.go#L274
[split-list]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/network/resources/virtual_network/list.go
[state-id-upgrade]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/resource/resources/resource_group_template_deployment/migration/resource_group_template_deployment_v0_to_v1.go
[state-upgrade-helper]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/tf/pluginsdk/state_upgrades.go#L32-L59
[state-upgrade-validator]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/resource.go#L1279-L1301
[state-upgrade-wrapper]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/sdk/wrapper_resource.go#L172-L177
[teamcity-configuration-test]: https://github.com/hashicorp/terraform-provider-azurerm/blob/0c50f4d4a0b4231c782750824dd031a4905a6361/.teamcity/tests/services.kt#L14-L20
[teamcity-project]: https://github.com/hashicorp/terraform-provider-azurerm/blob/0c50f4d4a0b4231c782750824dd031a4905a6361/.teamcity/components/project.kt#L58-L91
[terraform-graph]: https://developer.hashicorp.com/terraform/internals/graph
[typed-create]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/sdk/resource.go#L78-L81
[typed-diff]: https://github.com/hashicorp/terraform-provider-azurerm/blob/9b857752adca1691e6f0daad7cf519e254452f3c/internal/services/apimanagement/resources/api_management_workspace_api_version_set/r_schema.go#L78
[typed-importer]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/tf/pluginsdk/imports.go#L62
[typed-interfaces]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/sdk/resource.go
[typed-timeout]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/sdk/resource.go#L182-L197
[untyped-create-read]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/policy/resources/policy_definition/r_create.go#L139
[untyped-create-timeout]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/resource/resources/resource_group/r_create.go#L28
[untyped-group-create]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/resource/resources/resource_group/r_create.go#L33
[untyped-new-resource]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/resource.go#L976-L980
[untyped-read-timeout]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/policy/resources/policy_definition/r_read.go#L20
[untyped-shared-timeout]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/policy/resources/policy_definition/r_create.go#L29
[untyped-timeouts]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/timeouts/determine.go
[update-absence-read]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/apimanagement/resources/api_management_workspace/r_read.go#L25-L37
[update-alternative]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/postgres/resources/postgresql_flexible_server_virtual_endpoint/r_update.go#L38-L51
[update-apply]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/resource.go#L977-L991
[update-assertion]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/appservice/resources/service_plan/resource.go#L16-L23
[update-async]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/go-azure-sdk/resource-manager/dataprotection/2026-06-01/backupinstanceresources/method_backupinstancescreateorupdate.go#L53-L116
[update-base]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/automation/resources/automation_hybrid_runbook_worker_group/resource.go#L12-L18
[update-changes]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/resource_data.go#L233-L274
[update-child]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/managedredis/resources/managed_redis/r_update.go#L109-L127
[update-child-create]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/managedredis/resources/managed_redis/r_expand.go#L121-L136
[update-conflicts]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/schema.go#L272-L284
[update-create]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/apimanagement/resources/api_management_workspace/r_create.go#L20-L63
[update-delegated]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/resource/resources/resource_deployment_script_azure_cli/r_update.go#L11-L13
[update-delta]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/apimanagement/resources/api_management_workspace/r_update.go#L17-L61
[update-dependent]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/managedredis/resources/managed_redis/r_update.go#L83-L108
[update-disabled]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/privatednsresolver/resources/private_dns_resolver_forwarding_rule/r_update.go#L46-L56
[update-empty-list]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/networkmanager/resources/network_manager_ipam_pool_static_cidr/r_update.go#L42-L56
[update-empty-string]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/schema.go#L583-L601
[update-expander]: https://github.com/hashicorp/terraform-provider-azurerm/blob/9b857752adca1691e6f0daad7cf519e254452f3c/internal/services/privatednsresolver/resources/private_dns_resolver_forwarding_rule/r_update.go#L59
[update-get]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/go-azure-sdk/resource-manager/apimanagement/2024-05-01/workspace/method_get.go#L46-L50
[update-identity]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/containers/resources/container_registry_task/r_update.go#L37-L67
[update-immutable]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/automation/resources/automation_hybrid_runbook_worker/r_schema.go#L12-L56
[update-interface]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/sdk/resource.go#L127-L139
[update-method]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/automation/resources/automation_hybrid_runbook_worker_group/r_update.go#L17-L39
[update-nested]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/containers/resources/kubernetes_fleet_update_run/r_update.go#L38-L67
[update-omission]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/schema.go#L1745-L1753
[update-optional]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/mssqlmanagedinstance/resources/mssql_managed_instance/r_update.go#L146-L181
[update-output]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/storage/resources/storage_account_local_user/r_update.go#L66-L96
[update-parent]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/servicebus/resources/servicebus_namespace_customer_managed_key/r_update.go#L30-L48
[update-partial]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/resource/helpers/resource_deployment_script_common.go#L264-L298
[update-poller]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/go-azure-sdk/sdk/client/resourcemanager/poller.go#L16-L52
[update-prerequisite]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/mongocluster/resources/mongo_cluster/r_update.go#L75-L86
[update-projection]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/network/resources/nat_gateway/r_update.go#L40-L76
[update-readiness]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/dataprotection/resources/data_protection_backup_instance_cosmosdb_account/r_update.go#L57-L71
[update-registration]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/automation/registration.go#L62-L63
[update-remaining]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/mongocluster/resources/mongo_cluster/r_update.go#L137-L152
[update-reset]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/cdn/resources/cdn_frontdoor_firewall_policy/resource.go#L95-L119
[update-response]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/go-azure-sdk/sdk/client/client.go#L250-L276
[update-retention]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/network/resources/network_security_group/resource_test.go#L67-L106
[update-separate]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/oracle/resources/oracle_autonomous_database/r_update.go#L37-L83
[update-stub]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/containers/resources/kubernetes_cluster_extension/r_update.go#L32-L46
[update-sync]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/go-azure-sdk/resource-manager/apimanagement/2024-05-01/workspace/method_createorupdate.go#L50-L88
[update-timeout-long]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/mssqlmanagedinstance/resources/mssql_managed_instance/r_update.go#L22-L26
[update-timeout-source]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/resource.go#L919-L935
[update-timeout-test]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/provider/provider_test.go#L109-L112
[update-validation]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/resource.go#L1219-L1244
[update-virtual]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/appservice/resources/web_app_active_slot/r_update.go#L10-L16
[update-virtual-operation]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/appservice/resources/web_app_active_slot/r_create.go#L45-L56
[update-virtual-schema]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/appservice/resources/web_app_active_slot/r_schema.go#L11-L28
[update-write-only]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/schema.go#L967-L973
[update-zero]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/containerapps/resources/container_app_job/r_update.go#L78-L80
[update-zero-schema]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/containerapps/resources/container_app_job/r_schema.go#L49-L54
[uri-roles]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/monitor/resources/monitor_action_group/r_schema.go#L184
[validator-merge]: https://github.com/hashicorp/terraform-provider-azurerm/commit/e4dbe7e66af3ea58f7919b77c3d13b9da924ea97
[validator-review]: https://github.com/hashicorp/terraform-provider-azurerm/pull/33023#discussion_r3779746650
[virtual-identity]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/storage/resources/storage_account_static_website/resource.go#L34
[wildcard-rule]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/network/resources/network_security_rule/resource_test.go#L261
[windows-schema]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/compute/resources/windows_virtual_machine/r_schema.go
[write-only-defaults]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/schema.go#L1018-L1028
[write-only-get]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/tf/pluginsdk/write_only.go#L15-L25
[write-only-nested]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/iothub/resources/iothub_device_update_instance/r_create.go#L89-L108
[write-only-parents]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/schema.go#L1099-L1107
[write-only-path]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/resource_data.go#L751-L804
[write-only-plan]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/grpc_provider.go#L1222-L1225
[write-only-switch]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/horizondb/resources/horizondb_cluster/r_update.go#L117-L138
[write-only-validation]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/postgres/resources/postgresql_flexible_server/r_update.go#L37-L61

<!-- IMPLEMENTATION-CONTRACT-EOF -->
