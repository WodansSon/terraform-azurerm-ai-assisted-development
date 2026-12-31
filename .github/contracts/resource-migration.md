# Resource Migration Compliance Contract

## Consumers

- Consumer: `.github/skills/resource-migration/SKILL.md`
  - Role: Execute an explicitly requested managed resource migration
  - Requires EOF Load: yes

## Canonical sources of truth (precedence)

- The developer's explicit [`/aztf-migrate`](../skills/aztf-migrate/SKILL.md) request identifies the target. The checkout and its applicable instructions determine what is available and authorized.
- This contract owns the migration procedure. The [implementation contract](./implementation.md) owns the resulting code and the [testing contract](./testing.md) owns coverage and test execution.

Conflict resolution:

- Apply the shared rules to the target revision. If the prescribed destination cannot meet them within scope, stop and identify the conflict. Do not substitute a legacy destination or silently change public behavior.
- `MIG-*` rules are toolkit safeguards for authoring, not HashiCorp contributor requirements. Neither ordinary implementation nor local or committed review requires this procedure or its report. Review the resulting change under the applicable shared rules.

## Detailed companion guidance

Read each selected companion to EOF and verify its final marker before use.

- `.github/companions/resource-migration/resource-migration.md` illustrates each mode. This contract takes precedence over the examples.

## Rule IDs

[MIG-WF-*][mig-wf-rules] governs Identify, Classify, Baseline, Inventory, Map, Implement, Validate and Report, in that order. A stop ends work on the migration, not the obligation to report the reason and any partial changes.

## Evidence hierarchy

- Use the actual starting worktree, including local changes, and the edited checkout. Trace the same inputs through registrations, provider code, helpers, generated clients and SDK wrappers. Record revision, paths and symbols so the comparison survives a move.
- A check establishes only what ran against that version. Distinguish observations from static conclusions. Tests and documentation can expose intent or discrepancies. Siblings, file names and examples cannot supply missing target behavior.

<a name="mig-wf-rules"></a>

## Migration decisions

<a name="mig-wf-001"></a>

### MIG-WF-001: Identify the registered target and classify the request

- Require an explicit [`/aztf-migrate`](../skills/aztf-migrate/SKILL.md) handoff. Resolve the requested Terraform kind and name through effective registration to the factory or receiver and declaring package under [IMPL-WF-001A] and [IMPL-WF-001B]. Check each supported provider mode. Ask for clarification before editing if the target or starting implementation is ambiguous.
- Classification is read-only. Continue to baseline only when the entry point resumes a supported migration in the same invocation. Never treat a preview, file match or prior classification as authorization.
- **Untyped to packaged typed:** convert an already packaged untyped managed resource to `sdk.Resource` in place. If only a layout move was requested, stop without conversion and explain that the resource is already packaged.
- For a flat managed resource, require an explicit layout-only request before execution. For classification, verify that the PR opening and the same flat implementation on that PR both predate the affected service's move. Record the PR opening, the service's package transition on the base branch and a verifiable earlier PR revision (such as a reviewed head SHA) showing the registered factory or receiver. Trace that Terraform type to the current worktree. PR age, a filename or a commit's author date alone is insufficient.
- Stop before baseline if either condition fails or cannot be established. Explain the conflicting or missing evidence. Do not combine a package move with Terraform SDK conversion. A historical move does not waive [IMPL-WF-001] for a new Terraform type.
- **Flat untyped to packaged untyped:** move the eligible factory, callbacks and tests into the resource package, retaining the Plugin SDK.
- **Flat typed to packaged typed:** move the eligible receiver and tests into the resource package, retaining the AzureRM Typed SDK.
- Stop for other surfaces, incompatible revisions or requests to keep a flat destination. Do not infer migration from maintenance, a review, a state upgrade, a client change or a polling change.
- Only after confirming the managed resource is already typed and in its per-resource package, return **No migration needed** to the entry point without edits. The entry point owns the exact response.
- **Provenance**: Local safeguard.
- **Evidence**:
  - The [earlier registration][flat-registration] and [later registration][packaged-registration] show that SDK and location vary independently. The latter also contains a packaged untyped factory. The historical exception prevents a package move from silently replacing its Terraform callbacks.
  - The command boundary is a toolkit safeguard, not a provider convention. A classification establishes what can be migrated, not whether the developer wants edits.

<a name="mig-wf-002"></a>

### MIG-WF-002: Establish the baseline and inventory dependencies before editing

- Use the starting worktree, including staged, unstaged and relevant untracked work, not just `HEAD`. Account for local edits and deletions when mapping old paths to new ones. Stop before overwriting work if its intended result cannot be preserved.
- Capture the original outcomes below, including exceptions and failure paths. Identify which checks can establish a before-and-after comparison. Record unavailable checks separately from unknown behavior. Stop if required behavior or dependency ownership cannot be established.

| Area | Trace before and after |
| --- | --- |
| Registration | Kind, name, version gates, service membership, generation inputs and outputs, existing List parent and same-name lookup under [IMPL-WF-001D]. |
| List and Resource Identity | Establish effective registration, parent binding, identity schema, importer and result mapping under [IMPL-WF-002D] and [IMPL-WF-002E]. If no List exists, check whether the target API version can enumerate this type under [IMPL-WF-002]. Verify scope, returned IDs and identity prerequisites. Keep uncertainty about a possible enhancement separate from an unknown existing dependency. |
| Azure clients | Trace each Azure operation through helpers to its configured client under [IMPL-WF-006A]. Record the SDK, plane, endpoint, authorizer, API version and source of request scope independently of the Terraform SDK. An authentication import alone does not identify the operation client. |
| Configuration and state | Nested paths, types, flags, defaults, validation, conflicts, plan decisions, replacement, model mappings, schema version and old-state readers under [IMPL-SCHEMA-013], [IMPL-SCHEMA-018] and [IMPL-SCHEMA-020]. |
| Lifecycle | Supported operations, request targets and payloads, overwrite protection, ID and identity writes, import, refresh and drift, absence, Update resets, Delete ownership and errors. Compare the [refresh handoff][IMPL-WF-002F] and [deadlines, overrides, cancellation and waits][IMPL-WF-007]. Select [untyped Create][IMPL-WF-007B] or [typed operations][IMPL-WF-007A] independently for the source and destination. |
| Dependencies | Trace shared mappings and all affected callers under [IMPL-WF-001C], including other resources, lookups and Lists. Identify test owners, effective scenarios, assertions and reference examples that depend on the implementation. |
| Affected callers | Record the consumers of implementations, helpers and client wiring the migration may replace. Include supported provider modes, generated registrations, tests, callbacks and interfaces. |

- **Provenance**: Local safeguard.
- **Evidence**:
  - The [service registration][packaged-registration] exposes multiple kinds and SDKs. Looking only at the moved receiver can miss a dependent lookup or remove a still-needed service entry.

<a name="mig-wf-003"></a>

### MIG-WF-003: Map each behavior, then implement only the authorized migration

- Before writing, map each applicable baseline outcome and caller to its destination and verification method. Explain Terraform SDK adaptations from the actual wrapper. Stop for a missing behavioral equivalent, an unexplained difference or a pre-existing problem that prevents a compliant migration. Obtain a decision before changing behavior.
- For a typed destination, map declarations to their files under [IMPL-WF-001E], not one source file to one destination file. For an untyped destination, expose `RegisterResource()` from the package, keep the `SupportedResources()` key and preserve callback ownership, explicit refresh and timeout selection. Do not introduce a typed receiver or model.
- In every mode, evaluate each operation using the legacy Microsoft Azure SDK or Kermit under [IMPL-WF-006A]. Where the checkout supports an equivalent operation at the existing API version, migrate it to the supported replacement. Reuse configured clients and preserve unrelated callers.
- Keep supported clients. If the client or its support is unknown, or replacement requires an API upgrade or broader changes, stop before editing and identify the missing evidence or prerequisite. Handle API upgrades separately under [IMPL-WF-006]. If no equivalent exists, retain the existing operation and report the limitation only if retention is permitted; otherwise stop.
- Map each original consumer to its replacement or retained dependency. Remove code only when the migration has eliminated its last use and the required behavior is accounted for. Keep shared dependencies and leave unrelated code alone. If ownership or usage is uncertain, preserve the code and report the gap. For generated code, change the owning input and regenerate under [IMPL-WF-001D].
- Rebind every existing List use of the parent, including result construction. A migration does not create a new Terraform type. Do not add missing List or Resource Identity support. A feasible List retrofit is separate work under [IMPL-WF-002A].
- Apply the selected map, including required registration, generated outputs, dependent bindings and test adaptations. Preserve existing work. If an unexpected dependency expands scope, stop before expanding the edit. Report unrelated defects separately. Do not convert a lookup, add capabilities, rename fields or modernize unrelated code as a side effect.
- **Provenance**: Local safeguard.
- **Evidence**:
  - The [typed Create wrapper][create-wrapper] calls Read on success. Copying the old explicit refresh can produce two reads even when the operation names and schema match.
  - Compare a [legacy Read][legacy-read] with its [replacement][replacement-read]. The client and request arguments changed independently of the Terraform callback model. That change also switched API versions; it does not authorize an upgrade here. Applying client migration to every mode is a toolkit safeguard, not a requirement for every contributor's package move.
  - A [Kermit Read][kermit-read] moved to a [HashiCorp data plane client][kermit-replacement] at the same API version. The [service builder][kermit-wiring] kept both clients. Checking the call rather than removing every Kermit import protects other operations.
  - In a [client replacement][client-cleanup], the resource, lookup and acceptance test all switched before the old client could be removed. Checking the resource alone would miss two consumers.

<a name="mig-wf-004"></a>

### MIG-WF-004: Validate the result against the baseline

- Re-resolve the edited registrations and repeat each applicable comparison with the same configuration, prior state, provider mode and service response. Compare effective results, not field counts. Verify that local work survived moves and regeneration. Check for lost callers, stale references, unrelated edits and changed test selection.
- Verify the resulting package and Terraform SDK against the selected mode. An unintended SDK change during a layout move is a regression, not a wrapper adaptation.
- Leave provider-wide unused-code analysis to [HashiCorp CI][provider-ci]. Do not run it, wait for it or count it as an outstanding migration check.
- Compare List and Resource Identity with the baseline. Record **Preserved** for verified continuity and **Regression** for a proven migration-induced loss. For a previously absent List, record an **Observation** explaining feasible follow-up, missing prerequisites or a verified API limitation. For unresolved enumeration support, record a **Concern** naming the missing evidence. Neither blocks migration. An unverified existing binding is **Not verified**, not a missing feature.
- For replaced Azure clients, compare the actual request builders and final state under [IMPL-SCHEMA-006B]. Verify the endpoint, scope, API version, payload, response and error handling, pagination and polling where applicable. Record client replacements and retentions separately from the Terraform SDK decision.
- Run applicable permitted generation, compilation and focused tests against the affected packages. Verify the intended scenarios actually ran under [TEST-RUN-001]. Record commands, scope, results and limitations. Distinguish static comparison, local execution, live acceptance and prior-state verification.
- Correct migration-induced failures within scope and repeat affected comparisons. Stop on unresolved failures or regressions. Missing permission, unavailable tooling, skips and unmatched tests leave verification outstanding, not passed.

- **Provenance**: Local safeguard.
- **Evidence**:
  - [Provider CI][provider-ci] already owns repository-wide analysis. Repeating it for each migration would modify and regenerate files outside the affected packages.
  - The [typed wrapper][create-wrapper] reuses the write context. A successful build cannot establish the number of refreshes or their remaining budget. [TEST-RUN-001] distinguishes a passing scenario from a successful command.

<a name="mig-wf-005"></a>

### MIG-WF-005: Freeze the evidence for reporting

- Return the target, selected mode if known, source and destination, changes made, affected dependencies, decisions and reasons, comparison results, checks and remaining work. Include safe source locations for each material conclusion. Separate pre-existing findings from changes introduced here. Never include secrets, raw state or sensitive test output.
- Freeze the List and Resource Identity assessment for every mode. Distinguish optional follow-up from required corrections. If execution stops before a required check, record the limitation rather than inferring an outcome.
- Classify each applicable comparison by its evidence: **Preserved** for demonstrated equivalence, **SDK adaptation** for a necessary verified SDK difference, **Approved change** for a separately authorized difference with its approval, **Requires attention** for an unresolved decision, **Regression** for a proven unintended loss, or **Not verified** for missing evidence. An SDK difference does not excuse a regression.
- Distinguish no migration needed, stopped or partial work, implementation with outstanding verification and a verified migration. Do not claim completion with unresolved differences or outstanding required checks. Return the evidence to the caller without rendering or revising the findings during presentation.
- **Provenance**: Local safeguard.
- **Evidence**:
  - No provider convention prescribes an AI migration report. Separating implementation from verification prevents a moved test or unexecuted comparison from being reported as a pass.

<!-- Contract Rule References -->

[IMPL-SCHEMA-006B]: ../rules/implementation/IMPL-SCHEMA-006B.md#impl-schema-006b
[IMPL-SCHEMA-013]: ../rules/implementation/IMPL-SCHEMA-013.md#impl-schema-013
[IMPL-SCHEMA-018]: ../rules/implementation/IMPL-SCHEMA-018.md#impl-schema-018
[IMPL-SCHEMA-020]: ../rules/implementation/IMPL-SCHEMA-020.md#impl-schema-020
[IMPL-WF-001]: ../rules/implementation/IMPL-WF-001.md#impl-wf-001
[IMPL-WF-001A]: ../rules/implementation/IMPL-WF-001A.md#impl-wf-001a
[IMPL-WF-001B]: ../rules/implementation/IMPL-WF-001B.md#impl-wf-001b
[IMPL-WF-001C]: ../rules/implementation/IMPL-WF-001C.md#impl-wf-001c
[IMPL-WF-001D]: ../rules/implementation/IMPL-WF-001D.md#impl-wf-001d
[IMPL-WF-001E]: ../rules/implementation/IMPL-WF-001E.md#impl-wf-001e
[IMPL-WF-002]: ../rules/implementation/IMPL-WF-002.md#impl-wf-002
[IMPL-WF-002A]: ../rules/implementation/IMPL-WF-002A.md#impl-wf-002a
[IMPL-WF-002D]: ../rules/implementation/IMPL-WF-002D.md#impl-wf-002d
[IMPL-WF-002E]: ../rules/implementation/IMPL-WF-002E.md#impl-wf-002e
[IMPL-WF-002F]: ../rules/implementation/IMPL-WF-002F.md#impl-wf-002f
[IMPL-WF-006]: ../rules/implementation/IMPL-WF-006.md#impl-wf-006
[IMPL-WF-006A]: ../rules/implementation/IMPL-WF-006A.md#impl-wf-006a
[IMPL-WF-007]: ../rules/implementation/IMPL-WF-007.md#impl-wf-007
[IMPL-WF-007A]: ../rules/implementation/IMPL-WF-007A.md#impl-wf-007a
[IMPL-WF-007B]: ../rules/implementation/IMPL-WF-007B.md#impl-wf-007b
[TEST-RUN-001]: ../rules/testing/TEST-RUN-001.md#test-run-001

<!-- Internal Section Anchors -->

[mig-wf-rules]: #mig-wf-rules

<!-- External Sources and Examples -->

[client-cleanup]: https://github.com/hashicorp/terraform-provider-azurerm/commit/21db8b3e82ba22636ecebe0a5ed86f20c858f000
[create-wrapper]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/sdk/wrapper_resource.go#L57-L66
[flat-registration]: https://github.com/hashicorp/terraform-provider-azurerm/blob/3010203590be6b8533a79e80ed5100fddf9af0da/internal/services/relay/registration.go#L37-L62
[kermit-read]: https://github.com/hashicorp/terraform-provider-azurerm/blob/c16e19c03b2692893ec7fcb8d81f742a44acbd82/internal/services/keyvault/key_vault_key_resource.go#L510-L513
[kermit-replacement]: https://github.com/hashicorp/terraform-provider-azurerm/blob/a57ab070b58e54b4d6002231ac6998f662bf84b4/internal/services/keyvault/key_vault_key_resource.go#L513-L518
[kermit-wiring]: https://github.com/hashicorp/terraform-provider-azurerm/blob/a57ab070b58e54b4d6002231ac6998f662bf84b4/internal/services/keyvault/client/client.go#L56-L74
[legacy-read]: https://github.com/hashicorp/terraform-provider-azurerm/blob/8d54037e56f5d93ce83e6818408da0d725dbc11b/internal/services/cdn/cdn_frontdoor_endpoint_resource.go#L124-L133
[packaged-registration]: https://github.com/hashicorp/terraform-provider-azurerm/blob/aad5b95eb773f91ba4e90a9342d4260b7f0e5556/internal/services/relay/registration.go#L41-L66
[provider-ci]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/.github/workflows/pr-checks-combined.yaml#L612-L638#L41-L66
[replacement-read]: https://github.com/hashicorp/terraform-provider-azurerm/blob/21db8b3e82ba22636ecebe0a5ed86f20c858f000/internal/services/cdn/cdn_frontdoor_endpoint_resource.go#L125-L135

<!-- RESOURCE-MIGRATION-CONTRACT-EOF -->
